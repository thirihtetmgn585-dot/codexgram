import React, { useState } from 'react';
import { useWindowDimensions, Platform, Modal, Share, Alert, SafeAreaView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View, Image, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';

type Tab = 'home' | 'search' | 'create' | 'messages' | 'profile';
type SharedPost = { caption: string; image: string };

const colors = { ink: '#172033', muted: '#7e8799', purple: '#635bff', border: '#edf0f6', soft: '#f7f8fc' };
const photos = {
  mountain: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=900',
  city: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=900',
  dog: 'https://images.unsplash.com/photo-1552053831-71594a27632d?w=300',
  beach: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=900',
  avatar: 'https://i.pravatar.cc/150?img=47'
};

function Header({ onProfile, search }: { search:()=>void; onProfile: () => void }) {
  return <View style={[styles.column,styles.header]}><Text style={styles.logo}>Codexgram</Text><View style={styles.headerIcons}><Ionicons onPress={search} name="search-outline" size={23} color={colors.ink} /><TouchableOpacity onPress={() => Alert.alert('Notifications', 'Alex Rivera liked your post.\nMyo Phone sent you a message.')}><Ionicons name="notifications-outline" size={23} color={colors.ink} /></TouchableOpacity><TouchableOpacity onPress={onProfile}><Image source={{ uri: photos.avatar }} style={styles.avatarSmall} /></TouchableOpacity></View></View>;
}


type Person = {name:string;bio:string;avatar:string}
type Story = {uri:string; expires:number}
const initialProfile:Person={name:'Alex Rivera',bio:'Creator / Traveler',avatar:photos.avatar}

async function photo(){
 const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.55,base64:true})
 if(result.canceled)return
 const a=result.assets[0]
 const uri=a.uri.startsWith('data:')?a.uri:a.base64?'data:image/jpeg;base64,'+a.base64:a.uri
 if(uri.length>1800000)throw Error('Choose a smaller photo')
 return uri
}
function Pick({label,choose}:{label:string;choose:(uri:string)=>void}){
 const [error,setError]=useState('')
 return <View><TouchableOpacity style={styles.editButton} onPress={async()=>{
   try{setError('');const uri=await photo();if(uri)choose(uri)}
   catch(e){setError(e instanceof Error?e.message:'Could not open photos')}
 }}><Text style={styles.editText}>{label}</Text></TouchableOpacity>
 {!!error&&<Text style={{color:'#c33245'}}>{error}</Text>}</View>
}
function StoryRow({story,change,avatar}:{story?:Story;change:(value?:Story)=>void;avatar:string}) {
 const [active,show]=useState(-1)
 React.useEffect(()=>{
   if(!story)return
   const timer=setTimeout(()=>{change();show(-1)},Math.max(0,story.expires-Date.now()))
   return ()=>clearTimeout(timer)
 },[story,change])

  const stories = [
    ['Your story', story?.uri||avatar], ['Myo Phone', 'https://i.pravatar.cc/150?img=12'], ['demo.milo', photos.dog], ['demo.ly', 'https://i.pravatar.cc/150?img=32'], ['alex.rivera', 'https://i.pravatar.cc/150?img=5']
  ];
  return <>
 <Modal visible={active>=0} transparent animationType="fade" onRequestClose={()=>show(-1)}>
  <View style={{flex:1,backgroundColor:'#121526f5',padding:26,justifyContent:'center'}}>
   <Text style={{color:'white',fontWeight:'700',fontSize:18}}>{stories[active]?.[0]}</Text>
   {active>=0&&(active>0||story)?<Image resizeMode="contain" style={{height:'65%',width:'100%'}} source={{uri:active===0?story?.uri:[photos.avatar,photos.city,photos.dog,photos.beach,photos.mountain][active]}}/>:null}
   {active===0&&<View style={{backgroundColor:'white',padding:16,borderRadius:16}}>
    <Text>Visible in this demo for 24 hours</Text>
    <Pick label={story?'Replace story':'Add story'} choose={uri=>change({uri,expires:Date.now()+86400000})}/>
    {story&&<Text style={{padding:12,color:'#b22'}} onPress={()=>{change();show(-1)}}>Delete story</Text>}
   </View>}
   <Text style={{color:'white',padding:18,textAlign:'center'}} onPress={()=>show(-1)}>Close</Text>
  </View>
 </Modal>
 <ScrollView style={{flexGrow:0}} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.storyRow}>{stories.map(([name, uri], i) => <TouchableOpacity key={name} style={styles.story} onPress={()=>show(i)}><View style={[styles.storyRing, i === 0 && styles.storyRingOwn]}><Image source={{ uri }} style={styles.storyImage} /></View><Text style={styles.storyText} numberOfLines={1}>{name}</Text></TouchableOpacity>)}</ScrollView></>;
}


type Entry = SharedPost & {id:string; user:string; location:string; avatar:string; likes:number}
type Reaction = {liked?:boolean; saved?:boolean; comments?:string[]}
type Store = {posts:Entry[]; activity:Record<string,Reaction>; sent:string[]; profile?:Person; follows?:string[]; story?:Story; chats?:Record<string,string[]>}
const samples:Entry[] = [
  {id:'mountain',user:'alex.rivera',location:'Colorado, United States',image:photos.mountain,avatar:'https://i.pravatar.cc/150?img=5',likes:13,caption:"A few corners from this week's wander. #mountain"},
  {id:'city',user:'demo.milo',location:'Downtown',image:photos.city,avatar:'https://i.pravatar.cc/150?img=12',likes:28,caption:'Taking the long way home. No regrets. #city'}
]
function own(p:SharedPost):Entry {
  return {...p,id:String(Date.now()),user:'you',location:'My posts',avatar:photos.avatar,likes:0}
}
function Post({entry,activity,update,following,action}:{following:boolean;action:()=>void;entry:Entry;activity:Reaction;update:(patch:Reaction)=>void}) {
  const {user,location,image,avatar,caption:text}=entry
  const {liked,saved,comments=[]}=activity
  const [confirm,ask]=useState(false)
  const [shareText,showShare]=useState(false)
  const [comment,setComment]=useState('')
  const input=React.useRef<TextInput>(null)
  const likes=entry.likes+(liked?1:0)
  return <View style={styles.post}><View style={styles.postHeader}><Image source={{ uri: avatar }} style={styles.postAvatar} /><View style={{ flex: 1 }}><Text style={styles.postUser}>{user}</Text><Text style={styles.location}>{location}</Text></View>{user==='you'?<View>
  <Text style={styles.editText} onPress={()=>confirm?action():ask(true)}>{confirm?'Confirm delete':'Delete'}</Text>
  {confirm&&<Text onPress={()=>ask(false)}>Cancel</Text>}</View>:
  <Text style={[styles.editText,{padding:10}]} onPress={action}>{following?'Unfollow':'Follow'}</Text>}</View><Image source={{ uri: image }} style={styles.postImage} /><View style={styles.postActions}><TouchableOpacity onPress={() => update({liked:!liked})}><Ionicons name={liked ? 'heart' : 'heart-outline'} size={26} color={liked ? '#ec4d6b' : colors.ink} /></TouchableOpacity><Ionicons onPress={()=>input.current?.focus()} name="chatbubble-outline" size={23} color={colors.ink} /><Ionicons accessibilityLabel="Share caption" onPress={()=>Platform.OS==='web'?showShare(!shareText):Share.share({message:text})} name="paper-plane-outline" size={24} color={colors.ink} /><Ionicons accessibilityLabel={saved?"Unsave":"Save"} onPress={()=>update({saved:!saved})} name={saved?"bookmark":"bookmark-outline"} size={24} color={saved?colors.purple:colors.ink} style={{ marginLeft: 'auto' }} /></View>{shareText&&<Text selectable style={styles.comments}>Copy caption · {text}</Text>}<Text style={styles.likes}>{likes} {likes===1?'like':'likes'}</Text><Text style={styles.caption}><Text style={styles.postUser}>{user} </Text>{text}</Text>{comments.map((item, i) => <Text style={styles.comments} key={i}><Text style={styles.postUser}>you </Text>{item}</Text>)}<View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, marginTop: 8 }}><TextInput ref={input} value={comment} onChangeText={setComment} placeholder="Add a comment..." placeholderTextColor={colors.muted} style={{ flex: 1, borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 6, color: colors.ink }} /><TouchableOpacity onPress={() => { if (comment.trim()) { update({comments:[...comments,comment.trim()]}); setComment(''); } }}><Ionicons name="send" size={19} color={colors.purple} /></TouchableOpacity></View></View>;
}



const contacts=[
 ['Alex Rivera','Hey! That photo is beautiful.','https://i.pravatar.cc/150?img=5'],
 ['Myo Phone','Are you planning to go back?','https://i.pravatar.cc/150?img=12'],
 ['demo.milo','Hello!',photos.dog]
]
function Messages({data,save}:{data:Store;save:(v:Store)=>void}){
 const [index,select]=useState(-1)
 const [message,write]=useState('')
 const messages=(name:string)=>data.chats?.[name]??(name===contacts[0][0]?data.sent:[])
 const [name,first]=contacts[index]||[]
 const send=()=>{
   if(!message.trim())return
   save({...data,chats:{...data.chats,[name]:[...messages(name),message.trim()]}})
   write('')
 }
 return <ScrollView style={styles.scroll} contentContainerStyle={[styles.column,styles.messages]}>
  <Text style={styles.pageTitle}>{name||'Messages'}</Text>
  <Text style={styles.location}>Local demo · Messages stay on this device</Text>
  {index<0?contacts.map(([who,msg,avatar],i)=>
   <TouchableOpacity key={who} style={styles.messageRow} onPress={()=>select(i)}>
    <Image source={{uri:avatar}} style={styles.messageAvatar}/>
    <View style={{flex:1}}><Text style={styles.postUser}>{who}</Text>
    <Text numberOfLines={1} style={styles.location}>{messages(who).slice(-1)[0]||msg}</Text></View>
   </TouchableOpacity>):<>
    <Text style={[styles.editText,{paddingVertical:16}]} onPress={()=>{select(-1);write('')}}>All conversations</Text>
    <Text style={{padding:14,backgroundColor:colors.soft,borderRadius:16}}>{first}</Text>
    {messages(name).map((m,i)=><Text key={i} style={{alignSelf:'flex-end',maxWidth:'80%',backgroundColor:colors.purple,color:'white',padding:14,marginVertical:6,borderRadius:16}}>{m}</Text>)}
    <TextInput style={styles.loginInput} placeholder="Write a message..." onChangeText={write} value={message} onSubmitEditing={send}/>
    <TouchableOpacity style={styles.primaryButton} onPress={send}><Text style={styles.primaryText}>Send</Text></TouchableOpacity>
   </>}
 </ScrollView>
}
function CreatePost({ onShare }: { onShare: (post: SharedPost) => void }) { const [caption, setCaption] = useState('');  const [image, setImage] = useState(photos.beach); return <ScrollView style={styles.scroll} contentContainerStyle={[styles.column, styles.create]}><Text style={styles.pageTitle}>Create a new post</Text><Image source={{ uri: image }} style={{ width: '100%', height: 320, borderRadius: 16, marginTop: 20 }} /><Pick label="Choose photo" choose={setImage}/><TextInput value={caption} onChangeText={setCaption} placeholder="Write a caption..." placeholderTextColor={colors.muted} style={{ width: '100%', minHeight: 70, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 14, marginTop: 16, color: colors.ink }} multiline /><TouchableOpacity style={styles.primaryButton} onPress={() => { onShare({ caption, image });  }}><Text style={styles.primaryText}>Share post</Text></TouchableOpacity></ScrollView>; }

function Profile({ onLogout, posts, saved, render,person,save,count }: {person:Person;save:(p:Person)=>void;count:number;posts:Entry[];saved:Entry[];render:(p:Entry)=>React.ReactNode; onLogout: () => void }) { const [bookmarks,toggle]=useState(false)
 const [edit,setEdit]=useState(false)
 const [draft,setDraft]=useState(person)
 if(edit)return <ScrollView style={styles.scroll} contentContainerStyle={[styles.column,styles.profile]}>
  <Text style={styles.pageTitle}>Edit profile</Text>
  <Image style={styles.profileAvatar} source={{uri:draft.avatar}}/>
  <Pick label="Change picture" choose={avatar=>setDraft({...draft,avatar})}/>
  <TextInput accessibilityLabel="Display name" placeholder="Display name" maxLength={36} style={styles.loginInput} value={draft.name} onChangeText={name=>setDraft({...draft,name})}/>
  <TextInput accessibilityLabel="Bio" placeholder="Bio" maxLength={150} style={styles.loginInput} value={draft.bio} onChangeText={bio=>setDraft({...draft,bio})}/>
  <TouchableOpacity disabled={!draft.name.trim()} style={styles.primaryButton} onPress={()=>{save({...draft,name:draft.name.trim()});setEdit(false)}}><Text style={styles.primaryText}>Save profile</Text></TouchableOpacity>
  <Text style={{padding:16}} onPress={()=>{setDraft(person);setEdit(false)}}>Cancel</Text>
 </ScrollView>
 return <ScrollView style={styles.scroll} contentContainerStyle={[styles.column, styles.profile]}><View style={styles.profileTop}><Image source={{ uri: person.avatar }} style={styles.profileAvatar} /><View style={styles.stats}><View><Text style={styles.statNumber}>{posts.length}</Text><Text style={styles.location}>Posts</Text></View><View><Text style={styles.statNumber}>0</Text><Text style={styles.location}>Followers</Text></View><View><Text style={styles.statNumber}>{count}</Text><Text style={styles.location}>Following</Text></View></View></View><Text style={styles.profileName}>{person.name}</Text><Text style={styles.location}>{person.bio}</Text><TouchableOpacity onPress={()=>setEdit(true)} style={styles.editButton}><Text style={styles.editText}>Edit profile</Text></TouchableOpacity><TouchableOpacity style={[styles.editButton, { borderColor: '#f0c8cf', marginTop: 10 }]} onPress={onLogout}><Text style={[styles.editText, { color: '#d6455d' }]}>Log out</Text></TouchableOpacity><View style={styles.profileTabs}>
 <Text onPress={()=>toggle(false)} style={{color:bookmarks?colors.muted:colors.purple}}>My posts ({posts.length})</Text>
 <Text onPress={()=>toggle(true)} style={{color:bookmarks?colors.purple:colors.muted}}>Saved ({saved.length})</Text>
 </View><View style={{width:'100%'}}>{(bookmarks?saved:posts).map(render)}
 {!(bookmarks?saved:posts).length&&<Text style={styles.location}>{bookmarks?'Bookmark a post to see it here.':'Share your first photo.'}</Text>}</View></ScrollView>; }

function Login({ onLogin }: { onLogin: () => void }) { return <View style={[styles.column,styles.login]}><View style={styles.loginLogo}><Ionicons name="sparkles" size={30} color="#fff" /></View><Text style={styles.loginTitle}>Codexgram</Text><Text style={styles.loginSubtitle}>Real people. Real content.{'\n'}A brighter world tomorrow.</Text><TouchableOpacity style={styles.primaryButton} onPress={onLogin}><Text style={styles.primaryText}>Open demo</Text></TouchableOpacity>
 <Text style={styles.terms}>Local demo · Posts and messages stay on this device.</Text></View>; }


const key='codexgram_v2'
const session='codexgram_logged_in'
export default function App() {
 const {height}=useWindowDimensions()
 const [tab,setTab]=useState<Tab>('home')
 const [loggedIn,setLoggedIn]=useState(false)
 const [query,setQuery]=useState('')
 const [error,setError]=useState('')
 const [data,setData]=useState<Store|null>(null)
 const writes=React.useRef(Promise.resolve())
 React.useEffect(()=>{
   AsyncStorage.multiGet([session,key,'codexgram_post']).then(([[,login],[,raw],[,old]])=>{
     setLoggedIn(login==='true')
     setData(raw?JSON.parse(raw):{posts:old?[own(JSON.parse(old))]:[],activity:{},sent:[]})
   }).catch(()=>setError('Unable to load local data. Please restart.'))
 },[])
 React.useEffect(()=>{
   if(!data)return
   writes.current=writes.current.then(async()=>{
     await AsyncStorage.multiSet([[key,JSON.stringify(data)],[session,String(loggedIn)]])
     setError('')
   }).catch(()=>setError('Changes are only in memory. Check storage or use smaller photos.'))
 },[data,loggedIn])
 if(!data)return <SafeAreaView><Text>{error||'Loading Codexgram…'}</Text></SafeAreaView>
 const logout=()=>{setLoggedIn(false);setTab('home');setQuery('')}
 const person=data.profile||initialProfile
 const following=data.follows||[]
 const all=[...data.posts,...samples]
 const render=(p:Entry)=><Post key={p.id} entry={p.user==='you'?{...p,avatar:person.avatar}:p}
   following={following.includes(p.user)}
   action={()=>{
     if(p.user==='you'){
       const activity={...data.activity}
       delete activity[p.id]
       setData({...data,activity,posts:data.posts.filter(post=>post.id!==p.id)})
     }else setData({...data,follows:following.includes(p.user)?following.filter(u=>u!==p.user):[...following,p.user]})
   }} activity={data.activity[p.id]||{}}
   update={patch=>setData(d=>d&&({...d,activity:{...d.activity,[p.id]:{...d.activity[p.id],...patch}}}))}/>
 const results=all.filter(p=>[p.user,p.caption,p.location].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
 const content=tab==='home'?<>
   <Header search={()=>setTab('search')} onProfile={()=>setTab('profile')}/>
   <ScrollView style={styles.scroll} contentContainerStyle={styles.column}><StoryRow avatar={person.avatar} story={data.story} change={story=>setData(d=>d&&({...d,story}))}/>{all.map(render)}</ScrollView></>
   :tab==='search'?<>
     <View style={[styles.column,styles.searchBar]}><Ionicons name="search" size={19}/>
       <TextInput style={styles.searchInput} value={query} onChangeText={setQuery} placeholder="Search people, captions or places"/></View>
     <ScrollView style={styles.scroll} contentContainerStyle={styles.column}>{results.map(render)}{!results.length&&<Text style={styles.comments}>No results found</Text>}</ScrollView></>
   :tab==='messages'?<Messages data={data} save={setData}/>
   :tab==='profile'?<Profile person={person} count={following.length} save={profile=>setData({...data,profile})} posts={data.posts} saved={all.filter(p=>data.activity[p.id]?.saved)} render={render} onLogout={logout}/>
   :<CreatePost onShare={p=>{setData({...data,posts:[own(p),...data.posts]});setTab('home')}}/>
 return <SafeAreaView style={[styles.safe,Platform.OS==='web' && {height,maxHeight:height,flexGrow:0,flexBasis:height}]}><StatusBar barStyle="dark-content" />{!!error&&<Text accessibilityRole="alert">{error}</Text>}{!loggedIn ? <Login onLogin={() => setLoggedIn(true)} /> : <><View style={styles.content}>{content}</View><View style={[styles.column,styles.nav]}>{([['home', 'home-outline'], ['search', 'search-outline'], ['create', 'add-circle-outline'], ['messages', 'chatbubble-ellipses-outline'], ['profile', 'person-outline']] as const).map(([key, icon]) => <TouchableOpacity key={key} onPress={() => setTab(key)} style={styles.navButton}><Ionicons name={tab === key ? icon.replace('-outline', '') as any : icon as any} size={25} color={tab === key ? colors.purple : colors.muted} /><Text style={[styles.navLabel, tab === key && { color: colors.purple }]}>{key === 'create' ? '' : key}</Text></TouchableOpacity>)}</View></>}</SafeAreaView>; }

const styles = StyleSheet.create({ safe: { width:'100%',minHeight:0,alignSelf:'center',flex: 1, backgroundColor: '#fff' }, content: { flex: 1, minHeight:0 }, column:{width: '100%', maxWidth:560,alignSelf:'center'}, scroll:{flex:1,minHeight:0}, login: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: '#fff' }, loginLogo: { width: 68, height: 68, borderRadius: 20, backgroundColor: colors.purple, alignItems: 'center', justifyContent: 'center' }, loginTitle: { fontSize: 31, fontWeight: '800', color: colors.ink, marginTop: 15 }, loginSubtitle: { textAlign: 'center', color: colors.muted, lineHeight: 22, marginTop: 7, marginBottom: 23 }, loginInput: { width: '100%', height: 50, borderWidth: 1, borderColor: colors.border, borderRadius: 12, paddingHorizontal: 15, marginTop: 11, color: colors.ink }, or: { color: colors.muted, marginVertical: 17, fontSize: 12 }, socialButton: { width: '100%', height: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 10 }, socialText: { color: colors.ink, fontWeight: '700' }, terms: { color: colors.muted, fontSize: 10, textAlign: 'center', marginTop: 22 }, header: { height: 70, paddingHorizontal: 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.border }, logo: { fontSize: 24, fontWeight: '800', color: colors.ink, letterSpacing: -0.7 }, headerIcons: { flexDirection: 'row', alignItems: 'center', gap: 17 }, avatarSmall: { width: 29, height: 29, borderRadius: 15 }, storyRow: { paddingVertical: 18, paddingHorizontal: 17, gap: 17 }, story: { width: 62, alignItems: 'center' }, storyRing: { width: 58, height: 58, borderRadius: 29, padding: 2, borderWidth: 2, borderColor: colors.purple }, storyRingOwn: { borderColor: '#e8ebf3' }, storyImage: { flex: 1, borderRadius: 27 }, storyText: { fontSize: 11, color: colors.ink, marginTop: 5 }, post: { paddingBottom: 25, borderBottomWidth: 1, borderBottomColor: colors.border, marginBottom: 15 }, postHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, paddingBottom: 11 }, postAvatar: { width: 40, height: 40, borderRadius: 20, marginRight: 11 }, postUser: { fontWeight: '700', color: colors.ink }, location: { color: colors.muted, fontSize: 12, marginTop: 2 }, postImage: { width: '100%', height: 320, backgroundColor: colors.soft }, postActions: { flexDirection: 'row', alignItems: 'center', gap: 17, paddingHorizontal: 18, paddingTop: 12 }, likes: { fontWeight: '700', color: colors.ink, paddingHorizontal: 18, paddingTop: 8 }, caption: { color: colors.ink, paddingHorizontal: 18, paddingTop: 6, lineHeight: 20 }, comments: { color: colors.muted, paddingHorizontal: 18, paddingTop: 5 }, searchBar: { margin: 18, height: 45, borderRadius: 13, backgroundColor: colors.soft, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14 }, searchInput: { flex: 1, marginLeft: 8, color: colors.ink }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 3, padding: 3 }, gridImage: { width: '32.9%', aspectRatio: 1, backgroundColor: colors.soft }, nav: { height: 76, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', backgroundColor: '#fff' }, navButton: { alignItems: 'center', minWidth: 58 }, navLabel: { fontSize: 10, color: colors.muted, marginTop: 2 }, create: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 30 }, pageTitle: { fontSize: 26, fontWeight: '800', color: colors.ink, marginTop: 14 }, primaryButton: { backgroundColor: colors.purple, borderRadius: 12, paddingHorizontal: 22, paddingVertical: 14, marginTop: 20 }, primaryText: { color: '#fff', fontWeight: '700' }, messages: { padding: 20 }, messageRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.border }, messageAvatar: { width: 50, height: 50, borderRadius: 25, marginRight: 12 }, profile: { padding: 20 }, profileTop: { flexDirection: 'row', alignItems: 'center' }, profileAvatar: { width: 88, height: 88, borderRadius: 44, marginRight: 25 }, stats: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' }, statNumber: { fontSize: 18, fontWeight: '800', color: colors.ink, textAlign: 'center' }, profileName: { fontSize: 21, fontWeight: '800', color: colors.ink, marginTop: 18 }, editButton: { borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 11, alignItems: 'center', marginTop: 17 }, editText: { color: colors.ink, fontWeight: '700' }, profileTabs: { flexDirection: 'row', justifyContent: 'center', gap: 70, paddingVertical: 20, marginTop: 10, borderBottomWidth: 1, borderBottomColor: colors.border }
});
