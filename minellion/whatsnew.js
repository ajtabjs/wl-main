export const NOTICE="winter-2026";const e="minellion.notice";export function noticeDue(n,t=globalThis.localStorage){try{return t.getItem(e)===NOTICE?!1:(t.setItem(e,NOTICE),!n)}catch{return!1}}
