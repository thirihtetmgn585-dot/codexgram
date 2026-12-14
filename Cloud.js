import React,{useState} from "react";
import {registerRootComponent} from "expo";
import {View,Text,TextInput,Pressable,ScrollView,Image,StyleSheet,Platform,useWindowDimensions,SafeAreaView} from "react-native";
import {ClerkProvider,useAuth} from "@clerk/expo";
import {useSignIn,useSignUp} from "@clerk/expo/legacy";
import {tokenCache} from "@clerk/expo/token-cache";
import {ConvexReactClient,useConvexAuth,useMutation,useQuery} from "convex/react";
import {ConvexProviderWithClerk} from "convex/react-clerk";
import {anyApi} from "convex/server";
import * as Picker from "expo-image-picker";
import {fromByteArray,toByteArray} from "base64-js";
import Demo from "./App";

const url=process.env.EXPO_PUBLIC_CONVEX_URL;
const key=process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const client=url && key ? new ConvexReactClient(url) : null;
const api=anyApi.social;
const s=StyleSheet.create({
  page:{flex:1,backgroundColor:"#f6f7fc",paddingTop:Platform.OS==="android"?32:0},
  card:{width:"100%",maxWidth:540,alignSelf:"center",padding:18,gap:13},
  row:{flexDirection:"row",alignItems:"center",gap:8,flexWrap:"wrap"},
  title:{fontSize:26,fontWeight:"800",color:"#191931",flexGrow:1},
  field:{padding:14,borderRadius:14,backgroundColor:"white",borderColor:"#d9dcec",borderWidth:1,color:"#18203c"},
  item:{backgroundColor:"white",padding:14,gap:10,borderRadius:18},
  action:{paddingHorizontal:14,paddingVertical:12,borderRadius:14,backgroundColor:"#5548de"},
  muted:{color:"#565f79",lineHeight:21},
  photo:{width:"100%",aspectRatio:1,borderRadius:12,backgroundColor:"#edf0fa"},
});
function Button({title,onPress,disabled=false,quiet=false}){
  return <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
    style={[s.action,quiet&&{backgroundColor:"#ebe9ff"},disabled&&{opacity:0.5}]}>
    <Text style={{fontWeight:"700",color:quiet?"#4334bd":"white"}}>{title}</Text>
  </Pressable>;
}
function Field(props){
  return <TextInput style={s.field} autoCapitalize="none" placeholderTextColor="#686e83" {...props}/>;
}
function useTask(){
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  async function run(task){
    if(busy)return;
    setBusy(true);setError("");
    try{await task()}
    catch(e){setError(e.errors?.[0]?.longMessage||(typeof e.data==="string"?e.data:"")||
      (e.name==="UserNotice"?e.message:"Could not finish. Check the connection and try again."))}
    finally{setBusy(false)}
  }
  return {busy,run,notice:error?<Text accessibilityRole="alert" style={{color:"#b73249"}}>{error}</Text>:null};
}
function notice(message){const e=new Error(message);e.name="UserNotice";throw e}
function Login({demo}){
  const login=useSignIn(),registration=useSignUp();
  const [mode,change]=useState("login");
  const [email,setEmail]=useState(""),[password,setPassword]=useState(""),[code,setCode]=useState("");
  const {run,busy,notice:warning}=useTask();
  const submit=()=>run(async()=>{
    if(mode==="register"){
      await registration.signUp.create({emailAddress:email.trim(),password});
      await registration.signUp.prepareEmailAddressVerification({strategy:"email_code"});
      setPassword("");change("verify");return;
    }
    const verify=mode==="verify";
    const result=verify?await registration.signUp.attemptEmailAddressVerification({code:code.trim()})
      :await login.signIn.create({identifier:email.trim(),password});
    if(result.status!=="complete")notice("This account requires another factor. This preview supports email and password only.");
    await (verify?registration:login).setActive({session:result.createdSessionId});
  });
  return <ScrollView contentContainerStyle={s.card} keyboardShouldPersistTaps="handled">
    <Text style={s.title}>Codexgram</Text>
    <Text style={s.muted}>Cloud preview · Photos and usernames are visible to signed-in members. Use test data only.</Text>
    {mode==="verify"?<Field placeholder="Email verification code" value={code} onChangeText={setCode}/>:<>
      <Field placeholder="Email" value={email} keyboardType="email-address" onChangeText={setEmail}/>
      <Field placeholder="Password" value={password} secureTextEntry onChangeText={setPassword}/>
    </>}
    {warning}
    <Button disabled={busy||!login.isLoaded||!registration.isLoaded} title={mode==="verify"?"Verify email":mode==="register"?"Create account":"Sign in"} onPress={submit}/>
    <Button quiet disabled={busy} title={mode==="login"?"Register with email":"Return to sign in"} onPress={()=>{setPassword("");setCode("");change(mode==="login"?"register":"login")}}/>
    <Button quiet disabled={busy} title="Open local demo" onPress={demo}/>
  </ScrollView>
}
function Picture({id}){
  const row=useQuery(api.image,{id});
  const uri=React.useMemo(()=>row?"data:"+row.mime+";base64,"+fromByteArray(new Uint8Array(row.bytes)):null,[row]);
  return uri?<Image source={{uri}} style={s.photo}/>:<View style={s.photo}/>;
}
function Feed(){
  const posts=useQuery(api.feed,{});
  const heart=useMutation(api.heart),remove=useMutation(api.remove);
  const [confirm,ask]=useState(null);
  const {run,busy,notice:warning}=useTask();
  return <>{warning}{!posts?.length&&<Text style={s.muted}>{posts?"Share the first photo.":"Loading posts…"}</Text>}
    {posts?.map(p=><View style={s.item} key={p.id}>
      <Text style={{fontWeight:"700"}}>@{p.name}</Text>
      <Picture id={p.photo}/>
      {!!p.caption&&<Text>{p.caption}</Text>}
      <View style={s.row}>
        <Button quiet={!p.liked} disabled={busy} title={(p.liked?"Unlike · ":"Like · ")+p.count} onPress={()=>run(()=>heart({id:p.id}))}/>
        {p.mine&&<Button quiet disabled={busy} title={confirm===p.id?"Confirm delete":"Delete"} onPress={()=>confirm===p.id?run(()=>remove({id:p.id})):ask(p.id)}/>}
        {confirm===p.id&&<Button quiet title="Cancel" onPress={()=>ask(null)}/>}
      </View>
    </View>)}</>
}
function Composer({done}){
  const publish=useMutation(api.publish);
  const [file,choose]=useState(null),[caption,write]=useState("");
  const {run,busy,notice:warning}=useTask();
  return <>
    <Text style={s.muted}>Choose a JPEG or PNG up to 650 KB. All members can view your post.</Text>
    {file&&<Image source={{uri:file.uri}} style={s.photo}/>}
    <Button title="Choose photo" quiet disabled={busy} onPress={()=>run(async()=>{
      const result=await Picker.launchImageLibraryAsync({mediaTypes:["images"],base64:true,quality:0.45});
      if(result.canceled)return;
      const asset=result.assets[0];
      const encoded=asset.base64||asset.uri.split(",")[1];
      if(!encoded||encoded.length>866668)notice("Choose a smaller JPEG or PNG.");
      choose({uri:asset.uri,bytes:toByteArray(encoded).buffer});
    })}/>
    <Field placeholder="Write a caption" maxLength={500} value={caption} onChangeText={write}/>
    {warning}
    <Button title="Publish" disabled={!file||busy} onPress={()=>run(async()=>{await publish({photo:file.bytes,caption});done()})}/>
  </>;
}
function Thread({peer,back}){
  const rows=useQuery(api.thread,{peer:peer.id});
  const send=useMutation(api.send);
  const [body,write]=useState("");
  const {run,busy,notice:warning}=useTask();
  return <>
    <Button title="All members" quiet onPress={back}/>
    <Text style={s.title}>@{peer.name}</Text>
    {rows?.map(m=><View key={m.id} style={[s.item,{maxWidth:"85%",alignSelf:m.mine?"flex-end":"flex-start",backgroundColor:m.mine?"#e3e0ff":"white"}]}><Text>{m.body}</Text></View>)}
    <Field editable={!busy} placeholder="Write a message" value={body} onChangeText={write} maxLength={2000}/>
    {warning}
    <Button title="Send" disabled={busy||!body.trim()} onPress={()=>run(async()=>{await send({peer:peer.id,body});write("")})}/>
  </>
}
function Inbox(){
  const people=useQuery(api.people,{});
  const [peer,open]=useState(null);
  if(peer)return <Thread peer={peer} back={()=>open(null)}/>;
  return <><Text style={s.muted}>Choose a member to message</Text>
    {people?.length===0&&<Text>Waiting for another member to join.</Text>}
    {people?.map(p=><Button key={p.id} title={"@"+p.name} quiet onPress={()=>open(p)}/>)}</>
}
function Community(){
  const {signOut}=useAuth();
  const me=useQuery(api.me,{});
  const join=useMutation(api.join);
  const [name,setName]=useState(""),[tab,setTab]=useState("Feed");
  const {run,busy,notice:warning}=useTask();
  return <ScrollView key={tab} contentContainerStyle={s.card} keyboardShouldPersistTaps="handled">
    <View style={s.row}><Text style={s.title}>Codexgram</Text><Button quiet title="Sign out" onPress={()=>run(()=>signOut())}/></View>
    {warning}
    {me===undefined?<Text>Loading profile…</Text>:me===null?<>
      <Field value={name} onChangeText={setName} placeholder="Choose a public username" maxLength={24}/>
      <Button title="Create profile" disabled={busy} onPress={()=>run(()=>join({name}))}/>
    </>:<>
      <Text style={s.muted}>Cloud · @{me.name}</Text>
      <View style={s.row}>{["Feed","Post","Messages"].map(t=><Button title={t} key={t} quiet={t!==tab} onPress={()=>setTab(t)}/>)}</View>
      {tab==="Feed"?<Feed/>:tab==="Post"?<Composer done={()=>setTab("Feed")}/>:<Inbox/>}
    </>}
  </ScrollView>;
}
function Gate({demo}){
  const {isSignedIn,isLoaded,signOut,userId}=useAuth();
  const {isAuthenticated,isLoading}=useConvexAuth();
  if(!isLoaded)return <Text>Loading account…</Text>;
  if(!isSignedIn)return <Login demo={demo}/>;
  if(!isAuthenticated)return <View style={s.card}><Text>{isLoading?"Connecting…":"Check the Clerk Convex token template and issuer."}</Text>
    <Button title="Sign out" onPress={()=>signOut()}/></View>;
  return <Community key={userId}/>;
}
function Root(){
  const {height}=useWindowDimensions();
  const [local,setLocal]=useState(false);
  if(!client||!key)return <Demo/>;
  if(local)return <View style={{height}}><Demo/><View style={{position:"absolute",right:8,top:Platform.OS==="web"?10:48}}><Button quiet title="Cloud" onPress={()=>setLocal(false)}/></View></View>;
  return <ClerkProvider publishableKey={key} tokenCache={Platform.OS==="web"?undefined:tokenCache}>
    <ConvexProviderWithClerk client={client} useAuth={useAuth}>
      <SafeAreaView style={[s.page,Platform.OS==="web"&&{height,maxHeight:height}]}><Gate demo={()=>setLocal(true)}/></SafeAreaView>
    </ConvexProviderWithClerk>
  </ClerkProvider>;
}
registerRootComponent(Root);
