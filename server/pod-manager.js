import { createPod, expirePod, joinPod, movePod, POD_RULES } from '../src/lib/pods.js'

export function createPodManager({now=()=>Date.now()}={}) {
  const pods=new Map(), requests=new Map()
  function refresh(){for(const [id,pod] of pods){const next=expirePod(pod,now());if(next!==pod)pods.set(id,next)}}
  function list(){refresh();return [...pods.values()].map(p=>({...p,orders:p.orders.map(o=>({id:o.id,itemCount:o.itemCount,orderValue:o.orderValue,destination:{lat:o.destination.lat,lng:o.destination.lng}}))}))}
  function create(order){const n=requests.get(order.id)||0;if(n>=POD_RULES.maxRequestsPerOrder)throw new Error('Maximum of 3 pod requests reached for this order.');const p=createPod(order,{now:now()});requests.set(order.id,n+1);pods.set(p.id,p);return p}
  function join(id,order){refresh();const pod=pods.get(id);if(!pod)throw new Error('Pod not found.');const joined=joinPod(pod,order,{now:now()});pods.set(id,joined);return joined}
  function transition(id,state){const pod=pods.get(id);if(!pod)throw new Error('Pod not found.');const next=movePod(pod,state);pods.set(id,next);return next}
  return {list,create,join,transition,refresh}
}
