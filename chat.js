// What can't be said in Island Hopper's chat. Used by the server (worker.js), which has the last word, and by the page, so you're told straight away.
// Children play this and nobody is watching the chat, so: no rude words, and nothing that leads somewhere else (links, phone numbers, usernames).
export const CHAT_MAX = 80;
const AWAY = /https?:|www\.|\b[\w-]+(?:\s*\.|\s+dot\s+)(?:com|net|org|gg|io|co|me|tv|ly|app|xyz|link|site|dev|edu|uk|us|ca|ru)\b|@|\b(?:dis[ck]ord|snap ?chat|my snap|insta(?:gram)?|whats ?app|telegram|tik ?tok|kik|only ?fans)\b/i;
const NASTY = /\b(?:kill|hang|hurt|cut)\s*(?:your?|ur|u|my|him|her|them)?\s*sel(?:f|ves)\b|\b(?:kill|murder|shoot|stab) (?:you|u|him|her|them|everyone)\b|\bgo die\b|\bun ?alive\b|\bneck (?:your|ur)self\b|\b(?:what|where)(?:'?s| is| do| are)? (?:your|ur|you|u)\b.{0,12}\b(?:address|live|school|phone|number|real name)\b|\b(?:send|show) (?:me )?(?:a )?(?:pic|pics|photo|photos)\b/i;
export const tidyChat = s => String(s ?? '').normalize('NFKC').replace(/[\p{C}\p{Zl}\p{Zp}]/gu, ' ').replace(/\p{M}{2,}/gu, '').replace(/\s+/g, ' ').trim().slice(0, CHAT_MAX);
// why a message can't be sent, or '' when it's fine
export function chatTrouble(text, rude) {
  if (AWAY.test(text)) return "Links, usernames and other apps can't be shared here.";
  if (/\d(?:[\s().-]*\d){6,}/.test(text.replace(/\d+:\d\d(?:\.\d+)?/g, ''))) return "Phone numbers can't be shared here.";
  if (NASTY.test(text) || rude(text)) return "That can't be sent. Keep it friendly!";
  return '';
}
