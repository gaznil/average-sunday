// The one design of all screens (docs/BLUEPRINT.md, D8; docs/briefs/31). A feature brings words, never a style of its own.
// Words are cream, only the chosen thing is mango, panels are night and see-through. One typeface, one movement.
const TOKENS=`
:root{
  --cream:#ffecba;--mango:#ffb02e;--night:#0b0f0d;--ink:#1a130a;--danger:#ff5a3c;
  --panel:rgba(11,15,13,.66);--face:Sunday,'Baloo Chettan 2',system-ui,sans-serif;
  --move:.32s cubic-bezier(.22,1,.36,1);--corner:14px;
  --edge:clamp(24px,4vw,84px);
  --shade:0 1px 2px rgba(11,15,13,.55),0 2px 14px rgba(11,15,13,.45);
}
@media (max-width:780px){:root{--edge:20px}}
@media (max-height:540px){:root{--edge:max(26px,env(safe-area-inset-left),env(safe-area-inset-right))}}`
let done=false
export function design(){
  if(done) return
  done=true
  const style=document.createElement('style')
  style.textContent=TOKENS
  document.head.prepend(style)
}
/** Cut by hand with scissors, like the letters of the title: the mark of the chosen line and of the one button that goes on. */
export const CUT='polygon(1.5% 9%,98% 0,100% 91%,3.5% 100%)'
