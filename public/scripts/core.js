import * as firebase from "./firebase.js";
import * as stories from "./stories.js";
let body;
let passwordInput;
let backButtons=[];
let nextButtons=[];
let currentIndex=0;
export async function init(){
    console.log("Initializing...");
    body=document.getElementById("body");
    body.innerHTML=`
    <p>Welcome to XKCF! Please enter the password to continue. </p>
    <input type='password' id='password' placeholder='Enter Password'/>
    <p>hint: its not password123</p>
    <button id='submit'>Submit</button>
    `;
    console.log("Initialized");
    passwordInput=document.getElementById("password");
    const submitButton=document.getElementById("submit");
    try{if(JSON.parse(localStorage.getItem("xkcf_logged_in"))===true){submit();};}
    catch(e){console.error("Error parsing local storage:",e);};
    submitButton.addEventListener("click",async()=>{submit();});
    passwordInput.addEventListener("keydown",async(event)=>{if(event.key==="Enter"){submit();}});
};
export async function submit(){
    const password=passwordInput.value;
    let loggedIn=false;
    try{loggedIn=JSON.parse(localStorage.getItem("xkcf_logged_in"));}
    catch(e){console.error("Error parsing local storage:",e);}
    if(password===""&&!loggedIn){
        alert("Please enter a password.");
        return;
    };
    if(btoa(password)!=="cGFzc3dvcmQxMjM="&&!loggedIn){ //so secure. military level encryption. source: trust me bro
        alert("Incorrect password.");
        return;
    }else{
        try{localStorage.setItem("xkcf_logged_in","true");}
        catch(e){console.error("Error setting local storage:",e);}
        body.innerHTML=`
            <h2>Welcome!</h2>
            <p>You have successfully logged in.</p>
            <button id="storiesButton">Stories</button>
            <button id="postsButton">Posts</button>
            <div id="content"></div>
        `;
        const storiesButton=document.getElementById("storiesButton");
        const postsButton=document.getElementById("postsButton");
        storiesButton.addEventListener("click",()=>{loadStories();});
        postsButton.addEventListener("click",()=>{loadPosts();});
    };
};
export async function loadStories(){
    const contentDiv=document.getElementById("content");
    contentDiv.innerHTML=`
        <h3 id="title"></h3>
        <div id="author"></div>
        <button id="backButtonTop">Back</button>
        <button id="nextButtonTop">Next</button>
        <div id="storyContent"></div>
        <button id="backButtonBottom">Back</button>
        <button id="nextButtonBottom">Next</button>
        <p>Want to submit your own story? Click <a href="#" id="submitStory">here</a>.</p>
    `;
    const submitStory=document.getElementById("submitStory");
    submitStory.addEventListener("click",(event)=>{event.preventDefault();loadSubmitStoryForm();});
    backButtons=[document.getElementById("backButtonTop"),document.getElementById("backButtonBottom")];
    nextButtons=[document.getElementById("nextButtonTop"),document.getElementById("nextButtonBottom")];
    currentIndex=0;
    backButtons.forEach(button=>button.addEventListener("click",()=>navigate(-1)));
    nextButtons.forEach(button=>button.addEventListener("click",()=>navigate(1)));
    stories.loadStory(currentIndex);
    updateButtons();
};
export async function updateButtons(){
    backButtons.forEach(button=>button.disabled=currentIndex===0);
    nextButtons.forEach(button=>button.disabled=currentIndex===stories.count()-1);
};
export async function navigate(direction){
    const nextIndex=currentIndex+direction;
    if(nextIndex<0||nextIndex>=stories.count()){return;};
    currentIndex=nextIndex;
    stories.loadStory(currentIndex);
    updateButtons();
};
export async function loadPosts(){
    const contentDiv=document.getElementById("content");
    contentDiv.innerHTML=`
        <h3>Create a Post</h3>
        <p>Upload an image (optional, must be less than 1 MiB):</p>
        <input type="file" id="image" accept="image/*"/>
        <textarea id="post" rows="4" cols="50" placeholder="Type here..." style="resize:none !important;"></textarea>
        <input type="text" id="username" placeholder="ur name"/>
        <p>name is optional; leave blank for anon</p>
        <button id="postButton">Post</button>
        <button id="refreshButton">Refresh</button>
        <p>Posts will be displayed below:</p>
        <div id="posts"></div>
    `;
    const postButton=document.getElementById("postButton");
    const refreshButton=document.getElementById("refreshButton");
    const postInput=document.getElementById("post");
    const usernameInput=document.getElementById("username");
    if(localStorage.getItem("xkcf_username")){usernameInput.value=localStorage.getItem("xkcf_username");};
    postButton.addEventListener("click",post);
    postInput.addEventListener("keydown",async(event)=>{if(event.key==="Enter"&&event.ctrlKey){post();}});
    usernameInput.addEventListener("keydown",async(event)=>{if(event.key==="Enter"&&event.ctrlKey){post();}});
    refreshButton.addEventListener("click",async()=>{
        const page=await firebase.getReadable("posts");
        displayPosts(page.items,page.nextCursor);
    });
    const page=await firebase.getReadable("posts");
    displayPosts(page.items,page.nextCursor);
};
export async function loadSubmitStoryForm(){
    const contentDiv=document.getElementById("content");
    contentDiv.innerHTML=`
        <h3>Submit a Story</h3>
        <input type="text" id="storyTitleInput" placeholder="Story Title"/>
        <input type="text" id="storyAuthorInput" placeholder="Author Name"/>
        <textarea id="storyContentInput" rows="4" cols="50" placeholder="Type your story here..." style="resize:none !important;"></textarea>
        <button id="submitStoryButton">Submit Story</button>
    `;
    const submitStoryButton=document.getElementById("submitStoryButton");
    submitStoryButton.addEventListener("click",async()=>{
        const titleInput=document.getElementById("storyTitleInput");
        const authorInput=document.getElementById("storyAuthorInput");
        const contentInput=document.getElementById("storyContentInput");
        const title=titleInput.value.trim();
        const author=authorInput.value.trim()||"Anonymous";
        const content=contentInput.value.trim();
        if(title===""||content===""){
            alert("Please enter a title and content for your story.");
            return;
        };
        try{
            await firebase.write("stories",{title:title,author:author,content:content,createdAt:firebase.getTimestamp()});
            alert("Story submitted successfully! Please note that it may take some time for your story to be approved and appear on the site.");
            loadStories();
        }catch(error){
            console.error("Failed to submit story:",error);
            alert("Failed to submit story. Please try again.");
        };
    });
};
export async function post(){
    const postInput=document.getElementById("post");
    const usernameInput=document.getElementById("username");
    localStorage.setItem("xkcf_username",usernameInput.value);
    const username=usernameInput.value.trim()||"Anonymous";
    const content=postInput.value;
    if(content===""){
        alert("Please enter some content.");
        return;
    };
    const imageInput=document.getElementById("image");
    let image=null;
    try{if(imageInput.files.length>0){image=await firebase.imageToBase64(imageInput.files[0]);};}
    catch(error){
        console.error("Image upload failed:",error);
        alert(error.message);
        return;
    };
    console.log("Posting content:",content);
    console.log("Username:",username);
    image?console.log("Image:",image):console.log("No image uploaded");
    let id_try;
    try{
        id_try=await firebase.write("posts",{content:content,author:username,createdAt:firebase.getTimestamp(),image:image});
    }catch(error){
        console.error("Failed to create post:",error);
        alert("Failed to post. Please try again.");
        return;
    };
    const id=id_try?id_try:"unknown";
    console.log("Created post:",id);
    postInput.value="";
    imageInput.value="";
    const page=await firebase.getReadable("posts");
    displayPosts(page.items,page.nextCursor);
};
export async function addPost(post){
    const postsDiv=document.getElementById("posts");
    const postDiv=document.createElement("div");
    postDiv.className="post";
    if(post.author){
        const author=document.createElement("strong");
        author.textContent=post.author;
        postDiv.append(author,document.createElement("br"));
    };
    if(post.image){
        const image=document.createElement("img");
        image.src=post.image;
        image.style.maxWidth="100%";
        postDiv.appendChild(image);
    };
    const content=document.createElement("p");
    content.textContent=post.content;
    const timestamp=document.createElement("small");
    const dateStr=post.createdAt?new Date(post.createdAt.seconds*1000).toLocaleString():"Just now";
    timestamp.textContent=`Posted at: ${dateStr}`;
    postDiv.append(content,timestamp);
    postsDiv.appendChild(postDiv);
};
export async function displayPosts(posts,nextCursor,append=false){
    const postsDiv=document.getElementById("posts");
    if(!append){postsDiv.innerHTML="";};
    posts.forEach(post=>{addPost(post);});
    const oldButton=document.getElementById("loadMore");
    if(oldButton){oldButton.remove();};
    if(nextCursor){
        const loadMoreButton=document.createElement("button");
        loadMoreButton.id="loadMore";
        loadMoreButton.innerText="Load More";
        loadMoreButton.addEventListener("click",async()=>{
            const page=await getPostsFromFirebase(nextCursor);
            displayPosts(page.items,page.nextCursor,true);
        });
        postsDiv.appendChild(loadMoreButton);
    };
};
export async function getPostsFromFirebase(cursor=null){
    return firebase.getReadable("posts",20,cursor);
};
