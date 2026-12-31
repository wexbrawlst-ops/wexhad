* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; background: #0e1621; color: #fff; }
#app { display: flex; height: 100dvh; }

aside { width: 30%; max-width: 320px; background: #17212b; }
h1 { padding: 16px; color: #5eb5f7; font-size: 22px; }
li { list-style: none; padding: 14px 16px; cursor: pointer; }
li:hover, li.active { background: #2b5278; }

section { flex: 1; display: flex; flex-direction: column; min-width: 0; }
header { padding: 18px; background: #17212b; font-weight: bold; }
#messages { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 8px; }
.msg { align-self: flex-end; background: #2b5278; padding: 8px 14px; border-radius: 14px; max-width: 70%; overflow-wrap: anywhere; }

form { display: flex; gap: 8px; padding: 12px; background: #17212b; }
input { flex: 1; min-width: 0; padding: 12px; border: 0; border-radius: 10px; background: #242f3d; color: #fff; }
button { padding: 0 18px; border: 0; border-radius: 10px; background: #5eb5f7; color: #fff; cursor: pointer; }