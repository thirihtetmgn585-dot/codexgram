import {mutation,query} from "./_generated/server";
import {v,ConvexError} from "convex/values";

const fail = message => {throw new ConvexError(message)};
async function identity(ctx){
  const id=await ctx.auth.getUserIdentity();
  if(!id)fail("Sign in first.");
  return id.tokenIdentifier;
}
async function lookup(ctx){
  const subject=await identity(ctx);
  return ctx.db.query("members").withIndex("subject",q=>q.eq("subject",subject)).unique();
}
async function current(ctx){
  const member=await lookup(ctx);
  if(!member)fail("Choose a username.");
  return member._id;
}
const publicMember = m=>({id:m._id,name:m.name});
const pair = (a,b)=>[a,b].sort().join(":");
const members=v.id("members");
const posts=v.id("posts");

export const me=query({args:{},handler:async ctx=>{
  const m=await lookup(ctx);
  return m?publicMember(m):null;
}});
export const join=mutation({args:{name:v.string()},handler:async(ctx,{name})=>{
  name=name.trim().toLowerCase();
  if(!/^[a-z0-9_.]{3,24}$/.test(name))fail("Use 3–24 letters, digits, dots or underscores.");
  if(await lookup(ctx))fail("Profile already created.");
  if(await ctx.db.query("members").withIndex("name",q=>q.eq("name",name)).unique())fail("Username taken.");
  await ctx.db.insert("members",{subject:await identity(ctx),name});
}});
export const people=query({args:{},handler:async ctx=>{
  const id=await current(ctx);
  return (await ctx.db.query("members").withIndex("name").take(100))
    .filter(m=>m._id!==id).map(publicMember);
}});
export const thread=query({args:{peer:members},handler:async(ctx,{peer})=>{
  const id=await current(ctx);
  const rows=await ctx.db.query("messages").withIndex("pair",q=>q.eq("pair",pair(id,peer)))
    .order("desc").take(100);
  return rows.reverse().map(m=>({id:m._id,mine:m.from===id,body:m.body}));
}});
export const send=mutation({args:{peer:members,body:v.string()},handler:async(ctx,{peer,body})=>{
  const id=await current(ctx);
  if(id===peer||!await ctx.db.get(peer))fail("Choose another member.");
  body=body.trim();
  if(!body||body.length>2000)fail("Enter 1–2000 characters.");
  await ctx.db.insert("messages",{from:id,to:peer,pair:pair(id,peer),body});
}});

// Keep upload ownership attached to the authenticated mutation rather than accepting a client-supplied storage id.
export const publish=mutation({args:{photo:v.bytes(),caption:v.string()},handler:async(ctx,{photo,caption})=>{
  const author=await current(ctx);
  const bytes=new Uint8Array(photo);
  if(bytes.length>650000||bytes.length<4)fail("Choose a smaller JPEG or PNG (650 KB max).");
  const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  const png=bytes[0]===137&&bytes[1]===80&&bytes[2]===78&&bytes[3]===71;
  if(!jpeg&&!png)fail("Choose a JPEG or PNG.");
  if(caption.length>500)fail("Caption too long.");
  const image=await ctx.db.insert("images",{bytes:photo,mime:jpeg?"image/jpeg":"image/png"});
  await ctx.db.insert("posts",{author,caption:caption.trim(),photo:image,count:0});
}});
export const image=query({args:{id:v.id("images")},handler:async(ctx,{id})=>{
  await current(ctx);
  return await ctx.db.get(id);
}});
export const feed=query({args:{},handler:async ctx=>{
  const id=await current(ctx);
  const items=await ctx.db.query("posts").order("desc").take(25);
  return Promise.all(items.map(async p=>{
    const author=await ctx.db.get(p.author);
    const liked=await ctx.db.query("hearts").withIndex("post_member",q=>q.eq("post",p._id).eq("member",id)).unique();
    return {id:p._id,mine:p.author===id,name:author?.name||"Former member",photo:p.photo,
      caption:p.caption,liked:!!liked,count:p.count};
  }));
}});
export const heart=mutation({args:{id:posts},handler:async(ctx,{id})=>{
  const member=await current(ctx);
  const post=await ctx.db.get(id);
  if(!post)fail("This post was removed.");
  const row=await ctx.db.query("hearts").withIndex("post_member",q=>q.eq("post",id).eq("member",member)).unique();
  if(row)await ctx.db.delete(row._id);
  else await ctx.db.insert("hearts",{post:id,member});
  await ctx.db.patch(id,{count:post.count+(row?-1:1)});
}});
export const remove=mutation({args:{id:posts},handler:async(ctx,{id})=>{
  const member=await current(ctx);
  const post=await ctx.db.get(id);
  if(!post||post.author!==member)fail("Only the author can remove a post.");
  const rows=await ctx.db.query("hearts").withIndex("post_member",q=>q.eq("post",id)).collect();
  for(const row of rows)await ctx.db.delete(row._id);
  await ctx.db.delete(post.photo);
  await ctx.db.delete(id);
}});

