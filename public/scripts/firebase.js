import {initializeApp} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {initializeFirestore,doc,collection,getDoc,getDocs,addDoc,updateDoc,deleteDoc,serverTimestamp,query,orderBy,limit,startAfter,documentId} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const firebaseConfig={apiKey:"AIzaSyB3JQaanI_jrkMBj7AcNblkyW2Zrg7qZWk",authDomain:"xkcf-db-1f89a.firebaseapp.com",projectId:"xkcf-db-1f89a",storageBucket:"xkcf-db-1f89a.firebasestorage.app",messagingSenderId:"410642698460",appId:"1:410642698460:web:366bc5adde0a74872d6419",measurementId:"G-ZSQEBPPN75"};

let database;
export function load(){
    console.log("Firebase loading...");
    const app=initializeApp(firebaseConfig);
    database=initializeFirestore(app,{experimentalForceLongPolling:true});
    console.log("Firebase loaded");
    return [app,database];
};
export function getTimestamp(){return serverTimestamp();};
export async function read(path){
    const snapshot=await getDoc(doc(database,path));
    return snapshot.exists()?{...snapshot.data(),id:snapshot.id}:null;
};
export async function write(path,data){
    const reference=await addDoc(collection(database,path),data);
    return reference.id;
};
export async function update(path,data){
    await updateDoc(doc(database,path),data);
};
export async function removeExpiredOldestPost(){
    const snapshot=await getDocs(query(collection(database,"posts"),orderBy("createdAt","asc"),limit(1)));
    if(snapshot.empty){return false;};
    const oldest=snapshot.docs[0];
    const createdAt=oldest.data().createdAt;
    if(!createdAt||typeof createdAt.toDate!=="function"){
        throw new Error("The oldest post has no valid creation timestamp.");
    };
    const cutoff=new Date();
    cutoff.setFullYear(cutoff.getFullYear()-1);
    if(createdAt.toDate()<cutoff){
        await deleteDoc(oldest.ref);
        return true;
    };
    return false;
};
export async function getReadable(path,pageSize=20,cursor=null){
    const constraints=[orderBy("createdAt","desc"),orderBy(documentId()),limit(pageSize)];
    if(cursor){constraints.push(startAfter(cursor));};
    const snapshot=await getDocs(query(collection(database,path),...constraints));
    return{
        items:snapshot.docs.map(item=>({...item.data(),id:item.id})),
        nextCursor:snapshot.docs.length===pageSize?snapshot.docs.at(-1):null
    };
};
async function convertToAvif(file){
    try{
        const {encode}=await import("https://esm.sh/@jsquash/avif@2.1.1");
        const bitmap=await createImageBitmap(file);
        const canvas=document.createElement("canvas");
        canvas.width=bitmap.width;
        canvas.height=bitmap.height;
        const context=canvas.getContext("2d");
        context.drawImage(bitmap,0,0);
        bitmap.close();
        const imageData=context.getImageData(0,0,canvas.width,canvas.height);
        const encoded=await encode(imageData);
        return new Blob([encoded],{type:"image/avif"});
    }catch(error){
        console.warn("AVIF encoder unavailable, using original file:",error);
        return file;
    };
};
export async function imageToBase64(file){
    if(file.size>10*1024*1024){throw new Error("Source image is too large.");};
    let converted=file;
    if(file.type!=="image/avif"){converted=await convertToAvif(file);};
    const b64_converted=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(reader.error);
        reader.readAsDataURL(converted);
    });
    if(b64_converted.length>1000000){throw new Error("Image exceeds the 1 MiB limit.");};
    return b64_converted;
};
