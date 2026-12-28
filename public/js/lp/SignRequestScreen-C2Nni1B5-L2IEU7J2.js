import{a as F,b as j}from"./chunk-7CKSWXZW.js";import{a as z}from"./chunk-USNRK34F.js";import{g as P}from"./chunk-NL2IVLUW.js";import{a as I}from"./chunk-BGHXZQFQ.js";import{M as O}from"./chunk-QOJBTVE5.js";import"./chunk-M7XZIG4U.js";import"./chunk-3UK5FDUW.js";import"./chunk-PTMDIQUH.js";import{b as d}from"./chunk-K453PUER.js";import{A as x,B as E}from"./chunk-LBY43JM3.js";import"./chunk-66N64IKL.js";import"./chunk-BAN54LBO.js";import"./chunk-LPNZCY3P.js";import"./chunk-UTPH6I26.js";import"./chunk-ZNJ7N2SQ.js";import"./chunk-WOH3NOM2.js";import"./chunk-7N2R43XL.js";import"./chunk-LLS77TNI.js";import"./chunk-QCZJZLKO.js";import{E as R,H as D,J as f,Wa as N,ob as U,qb as M}from"./chunk-ZMLEQKG3.js";import{a as K,b as Q}from"./chunk-T2NWH3K7.js";import{b as v}from"./chunk-GP2Z5IJL.js";import"./chunk-XU32EBKZ.js";import"./chunk-RZ3XQ2IF.js";import"./chunk-P5JZMQEK.js";import"./chunk-QODESS6Z.js";import"./chunk-DGYEL4JF.js";import{d as L,p as A}from"./chunk-EHWR5ADB.js";import"./chunk-Z2MAAOEY.js";import"./chunk-ZAFZZHAK.js";import"./chunk-W65ACA4O.js";import"./chunk-GWIAOQDA.js";import"./chunk-HHB2L5HY.js";import"./chunk-WU5BFHLE.js";import"./chunk-QWVHHNLJ.js";import"./chunk-MWHZJJ4K.js";import"./chunk-YYTR7LNA.js";import"./chunk-DKGVME6D.js";import{e as _}from"./chunk-ZRMVGYCP.js";var t=_(Q(),1);var a=_(K(),1);var B=d.img`
  && {
    height: ${e=>e.size==="sm"?"65px":"140px"};
    width: ${e=>e.size==="sm"?"65px":"140px"};
    border-radius: 16px;
    margin-bottom: 12px;
  }
`,X=e=>{if(!L(e))return e;try{let i=A(e);return i.includes("\uFFFD")?e:i}catch{return e}},Y=e=>{try{let i=v.decode(e),o=new TextDecoder().decode(i);return o.includes("\uFFFD")?e:o}catch{return e}},Z=e=>{let{types:i,primaryType:o,...l}=e.typedData;return(0,t.jsxs)(t.Fragment,{children:[(0,t.jsx)(ie,{data:l}),(0,t.jsx)(z,{text:(s=e.typedData,JSON.stringify(s,null,2)),itemName:"full payload to clipboard"})," "]});var s},ee=({method:e,messageData:i,copy:o,iconUrl:l,isLoading:s,success:p,walletProxyIsLoading:g,errorMessage:u,isCancellable:h,onSign:c,onCancel:C,onClose:m})=>(0,t.jsx)(I,{title:o.title,subtitle:o.description,showClose:!0,onClose:m,icon:O,iconVariant:"subtle",helpText:u?(0,t.jsx)(re,{children:u}):void 0,primaryCta:{label:o.buttonText,onClick:c,disabled:s||p||g,loading:s},secondaryCta:h?{label:"Not now",onClick:C,disabled:s||p||g}:void 0,watermark:!0,children:(0,t.jsxs)(P,{children:[l?(0,t.jsx)(B,{style:{alignSelf:"center"},size:"sm",src:l,alt:"app image"}):null,(0,t.jsxs)(te,{children:[e==="personal_sign"&&(0,t.jsx)(k,{children:X(i)}),e==="eth_signTypedData_v4"&&(0,t.jsx)(Z,{typedData:i}),e==="solana_signMessage"&&(0,t.jsx)(k,{children:Y(i)})]})]})}),Ee={component:()=>{let{authenticated:e}=M(),{initializeWalletProxy:i,closePrivyModal:o}=N(),{navigate:l,data:s,onUserCloseViaDialogOrKeybindRef:p}=U(),[g,u]=(0,a.useState)(!0),[h,c]=(0,a.useState)(""),[C,m]=(0,a.useState)(),[S,w]=(0,a.useState)(null),[q,b]=(0,a.useState)(!1);(0,a.useEffect)((()=>{e||l("LandingScreen")}),[e]),(0,a.useEffect)((()=>{i(3e4).then((r=>{u(!1),r||(c("An error has occurred, please try again."),m(new E(new x(h,f.E32603_DEFAULT_INTERNAL_ERROR.eipCode))))}))}),[]);let{method:V,data:J,confirmAndSign:W,onSuccess:$,onFailure:G,uiOptions:n}=s.signMessage,H={title:n?.title||"Sign message",description:n?.description||"Signing this message will not cost you any fees.",buttonText:n?.buttonText||"Sign and continue"},y=r=>{r?$(r):G(C||new E(new x("The user rejected the request.",f.E4001_USER_REJECTED_REQUEST.eipCode))),o({shouldCallAuthOnSuccess:!1}),setTimeout((()=>{w(null),c(""),m(void 0)}),200)};return p.current=()=>{y(S)},(0,t.jsx)(ee,{method:V,messageData:J,copy:H,iconUrl:n?.iconUrl&&typeof n.iconUrl=="string"?n.iconUrl:void 0,isLoading:q,success:S!==null,walletProxyIsLoading:g,errorMessage:h,isCancellable:n?.isCancellable,onSign:async()=>{b(!0),c("");try{let r=await W();w(r),b(!1),setTimeout((()=>{y(r)}),1400)}catch(r){console.error(r);let T=r instanceof D&&r.code===R.MISSING_MFA_ENROLLMENT?r.message:"An error has occurred, please try again.";c(T),m(new E(new x(T,f.E32603_DEFAULT_INTERNAL_ERROR.eipCode))),b(!1)}},onCancel:()=>y(null),onClose:()=>y(S)})}},te=d.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 16px;
`,re=d.p`
  && {
    margin: 0;
    width: 100%;
    text-align: center;
    color: var(--privy-color-error-dark);
    font-size: 14px;
    line-height: 22px;
  }
`,ie=d(j)`
  margin-top: 0;
`,k=d(F)`
  margin-top: 0;
`;export{Ee as SignRequestScreen,ee as SignRequestView,Ee as default};
