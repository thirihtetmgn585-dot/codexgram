import {defineSchema, defineTable} from "convex/server";
import {v} from "convex/values";

export default defineSchema({
  members: defineTable({subject:v.string(), name:v.string()})
    .index("subject",["subject"]).index("name",["name"]),
  messages: defineTable({
    from:v.id("members"), to:v.id("members"), body:v.string(), pair:v.string()
  }).index("pair",["pair"]),
  images: defineTable({bytes:v.bytes(),mime:v.string()}),
  posts: defineTable({author:v.id("members"), caption:v.string(), photo:v.id("images"), count:v.number()})
    .index("author",["author"]),
  hearts: defineTable({post:v.id("posts"), member:v.id("members")})
    .index("post_member",["post","member"]),
});

