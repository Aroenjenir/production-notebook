/* Adapter for a public static export. No server endpoints or editing requests. */
window.HTPublished=(()=>{
 'use strict';
 const manifestURL=new URL(document.currentScript.dataset.manifest,document.baseURI);
 async function json(url){
  const response=await fetch(url,{cache:'no-store'});
  if(!response.ok)throw Error('A published file is missing. Upload the complete website folder.');
  return response.json();
 }
 let manifest;
 return {async api(path,data){
  if(data!==undefined)throw Error('Edit the notebook locally, then rebuild and publish the website.');
  if(path==='/api/session')return {editor:false,csrf:null};
  manifest??=json(manifestURL);
  const routes=(await manifest).routes,route=routes[path];
  if(!route)throw Error('This page is unavailable in the published website.');
  const result=await json(new URL(route,document.baseURI));
  if(result.error)throw Error(result.error);
  return result;
 }};
})();
