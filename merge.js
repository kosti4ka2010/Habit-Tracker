/* Cloud merge: compare against the last acknowledged snapshot, not device clocks. */
const htOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const htKeys=(...o)=>[...new Set(o.flatMap(x=>Object.keys(x||{})))];
const htCanon=x=>x===undefined?'undefined':x===null||typeof x!=='object'?JSON.stringify(x):Array.isArray(x)?'['+x.map(htCanon).join(',')+']':'{'+Object.keys(x).sort().map(k=>JSON.stringify(k)+':'+htCanon(x[k])).join(',')+'}';
function htEqual(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 if(Array.isArray(a)!==Array.isArray(b))return false;
 if(Array.isArray(a)){
  if(a.length!==b.length)return false;
  for(let i=0;i<a.length;i++)if(!htEqual(a[i],b[i]))return false;
 }else{
  const keys=Object.keys(a);
  if(keys.length!==Object.keys(b).length)return false;
  for(const k of keys)if(!htOwn(b,k)||!htEqual(a[k],b[k]))return false;
 }
 return true
}
const htClone=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
function htMerge(base,local,remote,picks=null){
 const conflicts=[];
 function choose(b,l,r,path){if(htEqual(l,r))return htClone(l);if(htEqual(l,b))return htClone(r);if(htEqual(r,b))return htClone(l);if(path.startsWith('entries/')&&picks?.has(path))return htClone(picks.get(path)==='remote'?r:l);conflicts.push(path);return htClone(l)}
 function map(b,l,r,path){const out=Object.create(null);for(const k of htKeys(b,l,r)){if(path==='preferences'&&k==='pins87'){
   const ids=a=>new Set(Array.isArray(a)?a.filter(x=>typeof x==='string'):[])
   const baseIds=ids(b?.[k]),left=ids(l?.[k]??b?.[k]),right=ids(r?.[k]??b?.[k])
   out[k]=[...new Set([...left,...right])].filter(id=>!baseIds.has(id)||left.has(id)&&right.has(id)).sort()
   continue
  }
  const x=choose(b?.[k],l?.[k],r?.[k],path+'/'+k);if(x!==undefined)out[k]=x}return out}

 // Preserve the common order and constrain insertions by their neighbours.
 // For concurrent inserts at the same gap both clients sort by stable ID.
 function ordered(b=[], l=[], r=[], path) {
   const toMap = a => Object.fromEntries(a.map(h => [h.id, h]));
   const items = map(toMap(b), toMap(l), toMap(r), path);
   const ids = a => a.map(h => h.id).filter(id => htOwn(items,id));
   const left = ids(l), right = ids(r);
   const localIds = new Set(left), remoteIds = new Set(right);
   const shared = ids(b).filter(id => localIds.has(id) && remoteIds.has(id));
   const baseIds = new Set(shared);
   const common = list => list.filter(id => baseIds.has(id));
   const order = choose(shared, common(left), common(right), path+'/order');
   const keys = Object.keys(items);
   const edges = new Map(keys.map(k => [k,new Set()]));
   const degree = new Map(keys.map(k => [k,0]));
   function connect(list, additionsOnly) {
     for (let i=1; i<list.length; i++) {
       const from=list[i-1], to=list[i];
       if (additionsOnly && baseIds.has(from) && baseIds.has(to)) continue;
       if (edges.get(from).has(to)) continue;
       edges.get(from).add(to);
       degree.set(to,degree.get(to)+1);
     }
   }
   connect(order,false);
   connect(left,true);
   connect(right,true);
   const ready = keys.filter(k => degree.get(k)===0).sort().reverse();
   const result = [];
   while (ready.length) {
     const k = ready.pop();
     result.push(items[k]);
     for (const to of edges.get(k)) {
       degree.set(to,degree.get(to)-1);
       if (degree.get(to)===0) {
         ready.push(to);
         if (ready.length>1) ready.sort().reverse();
       }
     }
   }
   if (result.length!==keys.length) {
     conflicts.push(path+'/order');
     return l;
   }
   return result;
 }
 const entries=s=>{const out=Object.create(null),d=s.data;function get(day,id){const k=JSON.stringify([day,id]);return out[k]||(out[k]={})}for(const [day,ids] of Object.entries(d.logs||{}))for(const id of ids)get(day,id).marked=true;for(const f of ['counts','notes','statuses'])for(const [day,row] of Object.entries(d[f]||{}))for(const [id,v] of Object.entries(row))get(day,id)[f]=v;return out};
 const B=base.data,L=local.data,R=remote.data;
 // A clean device can adopt an import verbatim, without rebuilding every log.
 if(htEqual(L,B)||htEqual(R,B)||htEqual(L,R)){
  const data=htClone(htEqual(L,B)?R:L);
  const preferences=map(base.preferences,local.preferences,remote.preferences,'preferences');
  return {snapshot:{version:1,data,preferences},conflicts}
 }
 const habits=ordered(B.habits,L.habits,R.habits,'habits'), categories=ordered(B.categories||[],L.categories||[],R.categories||[],'categories');
 const be=entries(base),le=entries(local),re=entries(remote),merged=map(be,le,re,'entries');
 const data={habits,logs:Object.create(null),counts:Object.create(null),notes:Object.create(null),statuses:Object.create(null),categories};
 const allowed=new Set(habits.map(h=>h.id));
 for(const [k,v] of Object.entries(merged)){const [day,id]=JSON.parse(k);if(!allowed.has(id)&&[...B.habits,...L.habits,...R.habits].some(h=>h.id===id)){if(!htEqual(v,be[k])&&(le[k]||re[k]))conflicts.push('deleted habit/'+id+'/'+day);continue}if(v.marked)(data.logs[day]||(data.logs[day]=[])).push(id);for(const f of ['counts','notes','statuses'])if(htOwn(v,f))(data[f][day]||(data[f][day]=Object.create(null)))[id]=v[f]}
 for(const k of htKeys(B,L,R))if(!['habits','logs','counts','notes','statuses','categories'].includes(k)){const v=choose(B[k],L[k],R[k],'data/'+k);if(v!==undefined)data[k]=v}
 const preferences=map(base.preferences,local.preferences,remote.preferences,'preferences');
 return {snapshot:{version:1,data,preferences},conflicts:[...new Set(conflicts)]};
}
