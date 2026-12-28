// Deterministic rendered-card fixture; no external traffic or live competitor pages.
import {readFile} from "node:fs/promises";
import assert from "node:assert/strict";
import vm from "node:vm";
const source=await readFile(new URL("../assets/mobile-scanner.js",import.meta.url),"utf8");
const fn=source.slice(source.indexOf("function capture(sites)"),source.indexOf("  function code()"));
class El {
  constructor(tag,text="",attrs={},children=[]){this.tagName=tag;this.innerText=text;this.attrs=attrs;this.children=children;for(const c of children)c.parentElement=this;this.href=attrs.href;}
  getClientRects(){return this.attrs.hidden?[]:[1];}
  closest(selector){if(this.attrs.hidden||["HEADER","FOOTER","NAV","FORM"].includes(this.tagName))return this;return this.parentElement?.closest(selector)||null;}
  matches(selector){return this.tagName==="ARTICLE";}
  querySelectorAll(selector){
    const out=[];for(const c of this.children){const match=selector==="a[href]"?c.tagName==="A":/^H[1-5]$/.test(c.tagName);if(match)out.push(c);out.push(...c.querySelectorAll(selector));}return out;
  }
}
const card=(title,desc,slug)=>new El("ARTICLE",title+" "+desc+" Learn more",{},[new El("H2",title),new El("P",desc),new El("A","Learn more",{href:"https://d360.com/en/offers/"+slug})]);
const a=card("Travel cashback","Get 10% cashback. Valid until 31 December 2027.","travel?token=secret");
const b=card("Dining discount","Get 20% off.","dining");
const hidden=card("Hidden offer","Get 99% off.","hidden");hidden.attrs.hidden=true;
const form=new El("FORM","secret",{},[new El("A","Private",{href:"https://d360.com/en/offers/private"})]);
const main=new El("MAIN","",{},[a,b,hidden,form]);
let result;
const context={URL,location:{href:"https://d360.com/en/offers"},document:{querySelectorAll:s=>main.querySelectorAll(s)},getComputedStyle:()=>({visibility:"visible"}),completion:x=>result=JSON.parse(decodeURIComponent(x.split("#mobile-batch=")[1]))};
const sites=[{id:"d360-bank",url:"https://d360.com/en/offers",patterns:["/en/offers/[^/?#]+"]}];
vm.runInNewContext("("+fn+")("+JSON.stringify(sites)+")",context);
assert.equal(result.offers.length,2);assert.equal(result.offers[0].title,"Travel cashback");assert.match(result.offers[0].summary,/31 December 2027/);
assert.equal(result.offers[0].url,"https://d360.com/en/offers/travel");assert(!JSON.stringify(result).includes("secret"));
context.location.href="https://barq.com/ar/offers/";
vm.runInNewContext("("+fn+")("+JSON.stringify(sites)+")",context);assert.equal(result.error,"source");

// Tiqmo redirects /en/offers to /offers and uses "Show Offer" buttons with plain-text titles; STC puts the date first.
const lk=(slug,label)=>new El("A",label,{href:"https://tiqmo.com/offers/"+slug});
const tq=(title,slug)=>new El("DIV",title+"\nShow Offer",{},[new El("P",title),lk(slug,"Show Offer")]);
const stc=new El("DIV","Valid until 20 Feb 2027\n2% Additional Cashback on purchases",{},[new El("A","Valid until 20 Feb 2027\n2% Additional Cashback on purchases",{href:"https://stcbank.com.sa/en/web/guest/w/2percentcashback"})]);
const main2=new El("MAIN","",{},[tq("Every Riyal Counts","35"),tq("Zero fees on transfers","34")]);
context.document={querySelectorAll:s=>main2.querySelectorAll(s)};
context.location.href="https://tiqmo.com/offers";
const sites2=[{id:"tiqmo",url:"https://tiqmo.com/en/offers",patterns:["/offers(?:/|\\?).+"]}];
vm.runInNewContext("("+fn+")("+JSON.stringify(sites2)+")",context);
assert.equal(result.offers.length,2);assert.equal(result.offers[0].title,"Every Riyal Counts");
const main3=new El("MAIN","",{},[stc]);context.document={querySelectorAll:s=>main3.querySelectorAll(s)};
context.location.href="https://www.stcbank.com.sa/en/offers";
vm.runInNewContext("("+fn+")("+JSON.stringify([{id:"stc-bank",url:"https://www.stcbank.com.sa/en/offers",patterns:["/en/web/guest/w/.+"]}])+")",context);
assert.equal(result.offers[0].title,"2% Additional Cashback on purchases");assert.match(result.offers[0].summary,/20 Feb 2027/);
console.log("Mobile scanner card scope, link sanitization, hidden/form exclusion, and source eligibility passed");
