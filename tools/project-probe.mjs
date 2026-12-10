#!/usr/bin/env node
// Local-only read-only inspector: never opens .env, source files or customer data.
import {execFileSync} from "node:child_process";
import {existsSync,lstatSync,readFileSync,writeFileSync} from "node:fs";
import {basename,join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {TYPES,STACKS,PROFILE_IDS,TASK_IDS} from "../src/catalog.mjs";
import {normalizeBaseline} from "../src/baseline.mjs";
function args(argv){
  const x={};for(let i=0;i<argv.length;i++){
    const flag=argv[i];if(flag==="--help"){x.help=true;continue;}
    if(!["--target","--type","--output"].includes(flag) || !argv[i+1] || argv[i+1].startsWith("--"))
      throw Error("Usage: node tools/project-probe.mjs --target <project-dir> --type saas|enterprise|mini-program|app [--output report.json]");
    const name=flag.slice(2);if(Object.hasOwn(x,name))throw Error("Duplicate "+flag);x[name]=argv[++i];
  }
  if(!x.help&&(!x.target||!x.type))throw Error("Missing --target or --type");
  return x;
}
const git=(path,...parameters)=>execFileSync("git",["-C",path,...parameters],{
  timeout:8000,maxBuffer:1024*1024,windowsHide:true,stdio:["ignore","pipe","pipe"]
}).toString("utf8").trim();
function check(root,path){
  let current=root;
  for(const part of path.split("/")){
    current=join(current,part);
    if(!existsSync(current) || lstatSync(current).isSymbolicLink())return false;
  }
  return true;
}
const all=(root,paths)=>paths.every(p=>check(root,p));
const any=(root,paths)=>paths.some(p=>check(root,p));

const STACK_MARKERS=[
  ["flutter",["pubspec.yaml"],["app"]],
  ["react-native",["metro.config.js"],["app"]],
  ["android",["settings.gradle"],["app"]],
  ["ios",["Podfile"],["app"]],
  ["mini-native",["project.config.json"],["mini-program"]],
  ["mini-taro",["taro.config.js"],["mini-program"]],
  ["mini-taro",["config/index.js"],["mini-program"]],
  ["mini-uniapp",["manifest.json","pages.json"],["mini-program"]],
  ["mini-cloud",["cloudfunctions"],["mini-program"]]
];

const LANGUAGE_MARKERS=[
  ["python",["pyproject.toml"]],["python",["requirements.txt"]],["python",["backend/requirements.txt"]],["python",["setup.py"]],
  ["javascript",["package.json"]],["go",["go.mod"]],["rust",["Cargo.toml"]]
];

function readEngineeringProfileMeta(root){
  if(!check(root,"ENGINEERING_PROFILE.yaml"))return null;
  const fp=join(root,"ENGINEERING_PROFILE.yaml");
  let st;try{st=lstatSync(fp);}catch{return null;}
  if(!st.isFile()||st.isSymbolicLink()||st.size>262144)return null;
  let text;try{text=readFileSync(fp,"utf8");}catch{return null;}
  const lines=text.replace(/\r\n/g,"\n").split("\n");
  let inProject=false;
  let inProfilesList=false;
  let language=null,stack=null,profiles=null,unknownProfiles=[];
  for(const raw of lines){
    const trimmed=raw.trim();
    if(!trimmed||trimmed.startsWith("#"))continue;
    const indent=raw.match(/^ */)[0].length;
    if(indent===0){
      inProject=trimmed==="project:";
      inProfilesList=false;
      continue;
    }
    if(!inProject)continue;
    if(inProfilesList&&trimmed.startsWith("- ")){
      const val=trimmed.slice(2).trim().replace(/^["']|["']$/g,"");
      if(PROFILE_IDS.includes(val))profiles.push(val);
      else if(val)unknownProfiles.push(val);
      continue;
    }
    inProfilesList=false;
    const m=trimmed.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if(!m)continue;
    const[,k,v]=m;
    const scalar=v.trim().replace(/^["']|["']$/g,"");
    if(k==="language"&&scalar)language=scalar.toLowerCase();
    else if(k==="stack"&&scalar)stack=scalar.toLowerCase();
    else if(k==="profiles"){
      if(v.trim()==="[]")profiles=[];
      else if(v.trim().startsWith("[")&&v.trim().endsWith("]")){
        profiles=[];
        for(const item of v.trim().slice(1,-1).split(",").map(x=>x.trim().replace(/^["']|["']$/g,"")).filter(Boolean)){
          if(PROFILE_IDS.includes(item))profiles.push(item);
          else unknownProfiles.push(item);
        }
      }else if(v.trim()===""){
        profiles=[];
        inProfilesList=true;
      }
    }
  }
  return{language,stack,profiles,unknownProfiles};
}

export function inspectTargetStack(root){
  const ep=readEngineeringProfileMeta(root);
  let markerStack=null;
  for(const[id,paths]of STACK_MARKERS){
    if(all(root,paths)){markerStack=id;break;}
  }
  if(!markerStack&&any(root,["android","ios"]))markerStack="react-native";
  if(!markerStack&&check(root,"miniprogram"))markerStack="mini-native";
  const detectedLanguages=[];
  for(const[lang,paths]of LANGUAGE_MARKERS){
    if(all(root,paths)&&!detectedLanguages.includes(lang))detectedLanguages.push(lang);
  }
  const declaredStack=ep?.stack&&STACKS.some(s=>s.id===ep.stack)?ep.stack:null;
  const stack=declaredStack??markerStack??null;
  const language=ep?.language??(stack==="flutter"?"dart":detectedLanguages[0]??null);
  return{
    hasEngineeringProfile:ep!==null,
    hasDeclaredProfiles:Array.isArray(ep?.profiles),
    profiles:ep?.profiles??null,
    unknownProfiles:ep?.unknownProfiles??[],
    language,
    stack,
    detectedLanguages,
    markerStack
  };
}

function suggest(root,type,detected,observed){
  const notes=[];
  let stack=null;
  for(const [id,paths,types] of STACK_MARKERS){
    if(!types.includes(type))continue;
    if(all(root,paths)){stack=id;break;}
  }
  if(type==="app"&&!stack&&any(root,["android","ios"]))stack="react-native";
  if(type==="mini-program"&&!stack&&check(root,"miniprogram"))stack="mini-native";
  if(type==="app"&&!stack&&observed?.stack&&STACKS.some(s=>s.id===observed.stack&&s.appliesTo.includes("app")))
    stack=observed.stack;
  if(type==="mini-program"&&!stack&&observed?.stack&&STACKS.some(s=>s.id===observed.stack&&s.appliesTo.includes("mini-program")))
    stack=observed.stack;
  if(type==="app"&&!stack)notes.push("未识别到 Flutter / React Native / Android / iOS 工程标记；技术路线需人工确认。");
  if(type==="mini-program"&&!stack)notes.push("未识别到原生 / Taro / uni-app / 云开发标记；技术路线需人工确认。");

  const nonMobileObserved=type==="app"&&!stack&&(
    observed?.hasDeclaredProfiles||
    (observed?.language&&!["dart","kotlin","swift","objective-c"].includes(observed.language))||
    detected.includes("python")
  );
  const profiles=new Set(
    observed?.hasDeclaredProfiles
      ? observed.profiles
      : nonMobileObserved
        ? (detected.includes("python")||check(root,"backend")?["backend"]:[])
        : TYPES[type].profiles
  );
  if(nonMobileObserved)notes.push("检测到非移动工程声明或语言标记，未自动套用 flutter/mobile Profiles。");
  if(check(root,"backend")&&!observed?.hasDeclaredProfiles)profiles.add("backend");
  if(check(root,"frontend")&&!observed?.hasDeclaredProfiles)profiles.add("web");
  if(check(root,"evals")&&!observed?.hasDeclaredProfiles)profiles.add("ai-application");
  if((check(root,"migrations")||check(root,"alembic.ini"))&&!observed?.hasDeclaredProfiles)profiles.add("saas");
  const suggestedProfiles=[...profiles].filter(p=>PROFILE_IDS.includes(p));

  const tasks=new Set(["feature"]);
  if(detected.includes("migrations"))tasks.add("migration");
  if(detected.includes("ci")&&!detected.includes("tests"))notes.push("检测到 CI 但没有测试目录；建议先 investigation，再补最小测试。");
  if(!detected.includes("tests"))notes.push("未检测到测试目录；任何“已完成”声明都缺少可复现证据。");
  if(!detected.includes("agent-guidance"))notes.push("未检测到 AGENTS.md / CLAUDE.md；Agent 交接前应补项目边界说明。");
  const suggestedTasks=[...tasks].filter(t=>TASK_IDS.includes(t));

  return {stack,profiles:suggestedProfiles,tasks:suggestedTasks,notes};
}

export function probeProject({target,type}){
  if(!Object.hasOwn(TYPES,type))throw Error("Unknown project type: "+type);
  const root=resolve(target);
  if(!existsSync(root)||!lstatSync(root).isDirectory()||lstatSync(root).isSymbolicLink())
    throw Error("Target must be an existing real directory");
  let headSha="UNKNOWN",dirty=null;
  try{
    const gitRoot=resolve(git(root,"rev-parse","--show-toplevel"));
    if(gitRoot!==root)throw Error("Target must be the Git repository root");
    headSha=git(root,"rev-parse","HEAD");
    dirty=git(root,"status","--porcelain").length>0;
  }catch(e){
    if(e.message==="Target must be the Git repository root")throw e;
  }
  const markers=[
    ["git",".git"],["python","pyproject.toml"],["python","requirements.txt"],
    ["python","backend/requirements.txt"],["node","package.json"],
    ["frontend","frontend/package.json"],["docker","Dockerfile"],
    ["docker","docker-compose.yml"],["docker","infra/docker-compose.yml"],
    ["ci",".github/workflows"],["tests","test"],["tests","tests"],
    ["tests","backend/tests"],["migrations","alembic.ini"],
    ["migrations","backend/alembic"],["agent-guidance","AGENTS.md"],
    ["agent-guidance","CLAUDE.md"],["env-example",".env.example"]
  ];
  const detected=[...new Set(markers.filter(([,file])=>check(root,file)).map(([tag])=>tag))];
  const observed=inspectTargetStack(root);
  return normalizeBaseline({
    schemaVersion:1,kind:"LOCAL_PROJECT_BASELINE",status:"READ_ONLY_DISCOVERY",
    name:basename(root),projectType:type,headSha,dirty,detected,
    suggestions:suggest(root,type,detected,observed)
  });
}
export function main(argv=process.argv.slice(2)){
  const opts=args(argv);
  if(opts.help){console.log("node tools/project-probe.mjs --target ../project --type saas [--output baseline.json]");return;}
  const baseline=probeProject(opts);
  const result=JSON.stringify(baseline,null,2)+"\n";
  if(opts.output){
    writeFileSync(resolve(opts.output),result,{flag:"wx",mode:0o600});
    console.log("Baseline written locally; NOT_RUN. Review before importing.");
  }else console.log(result);
  return baseline;
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{main();}catch(e){console.error("ERROR: "+e.message);process.exitCode=1;}
}
