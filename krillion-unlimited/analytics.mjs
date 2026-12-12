import {controlOf,isVariant} from './experiments.mjs';
export const analyticsAllowed=false,aid='',page='offline',SITE='playkrillion';
export const track=()=>{},experimentArms=()=>({});
export const phName=name=>'pk_'+name.toLowerCase().replace(/[^a-z0-9]+/g,'_');
export async function experiment(key){const forced=new URLSearchParams(location.search).get('exp_'+key);return isVariant(key,forced)?forced:controlOf(key);}
