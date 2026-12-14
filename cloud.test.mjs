import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {transformSync} from "@babel/core";

const require=createRequire(import.meta.url);
const read=file=>readFileSync(new URL(file,import.meta.url),"utf8");
test("Cloud entry and backend parse",()=>{
  for(const file of ["Cloud.js","convex/schema.js","convex/auth.config.js","convex/social.js"]){
    require("@babel/parser").parse(read(file),{sourceType:"module",plugins:["jsx"]});
  }
});

// Run the actual handlers with fake identities and a minimal in-memory DB.
// This does not emulate Convex validation, transaction retries or subscriptions.
const api={};
const {code}=transformSync(read("convex/social.js"),{
  configFile:false,babelrc:false,plugins:["@babel/plugin-transform-modules-commonjs"]
});
const wrap=definition=>definition.handler;
const stub=()=>({mutation:wrap,query:wrap,ConvexError:Error,v:{id(){},string(){},bytes(){}}});
new Function("exports","require",code)(api,stub);
function fixture(){
  let sequence=0;
  const records=new Map();
  const db={
    get:id=>records.get(id),
    insert(table,value){
      const id=table+"-"+ ++sequence;
      records.set(id,{...value,_id:id});
      return id;
    },
    patch(id,value){Object.assign(records.get(id),value)},
    delete:id=>records.delete(id),
    query(table){
      let rows=[...records.values()].filter(row=>row._id.startsWith(table+"-"));
      return {
        eq(k,v){rows=rows.filter(row=>row[k]===v);return this},
        withIndex(name,filter){if(filter)filter(this);return this},
        unique:()=>{assert.ok(rows.length<=1);return rows[0]??null},
        order(){rows.reverse();return this},
        take:n=>rows.slice(0,n),
        collect:()=>rows
      };
    }
  };
  return subject=>({db,auth:{getUserIdentity:()=>subject?{tokenIdentifier:subject}:null}});
}
test("Membership and conversation isolation",async()=>{
  const ctx=fixture(), a=ctx("one"), b=ctx("two"), c=ctx("three");
  await assert.rejects(api.feed(ctx(null)),/Sign in/);
  await assert.rejects(api.people(a),/username/);
  await api.join(a,{name:"River"});
  await assert.rejects(api.join(b,{name:" RIVER "}),/taken/);
  await api.join(b,{name:"lake"});
  await api.join(c,{name:"mountain"});
  const alice=await api.me(a),bob=await api.me(b);
  assert.deepEqual(Object.keys(alice).sort(),["id","name"]);
  await assert.rejects(api.send(a,{peer:alice.id,body:"text"}),/another/);
  await assert.rejects(api.send(a,{peer:bob.id,body:" "}),/Enter/);
  await api.send(a,{peer:bob.id,body:" hello "});
  await api.send(b,{peer:alice.id,body:"hi"});
  assert.deepEqual((await api.thread(b,{peer:alice.id})).map(m=>[m.mine,m.body]),[[false,"hello"],[true,"hi"]]);
  assert.deepEqual(await api.thread(c,{peer:alice.id}),[]);
  assert.deepEqual(await api.thread(c,{peer:bob.id}),[]);
});
test("Photos, likes, ownership and cleanup",async()=>{
  const ctx=fixture(),a=ctx("a"),b=ctx("b");
  await api.join(a,{name:"one"});await api.join(b,{name:"two"});
  await assert.rejects(api.publish(a,{photo:new ArrayBuffer(660000),caption:""}),/smaller/);
  await api.publish(a,{photo:new Uint8Array([255,216,255,1]).buffer,caption:" morning "});
  const [post]=await api.feed(b);
  assert.equal(post.caption,"morning");
  assert.equal(post.mine,false);
  await assert.rejects(api.remove(b,post),/author/);
  await api.heart(b,post);
  assert.equal((await api.feed(a))[0].count,1);
  assert.equal((await api.feed(b))[0].liked,true);
  await api.heart(b,post);
  assert.equal((await api.feed(a))[0].count,0);
  await api.heart(a,post);
  await api.remove(a,post);
  assert.deepEqual(await api.feed(b),[]);
  assert.equal(await api.image(a,{id:post.photo}),undefined);
  assert.deepEqual(a.db.query("hearts").collect(),[]);
});
