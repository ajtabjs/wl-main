export const HOLDOUT_PERCENT=10;export function inHoldout(e){const n=String(e??"");let t=2166136261;for(let o=0;o<n.length;o++)t^=n.charCodeAt(o),t=Math.imul(t,16777619);return(t>>>0)%100<10}
