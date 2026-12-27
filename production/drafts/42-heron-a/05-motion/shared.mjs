const parent=new URL('../../',import.meta.url);
const root=new URL(parent.pathname.endsWith('/production/drafts/')?'../../':'../',parent);
export const shared=file=>import(new URL('web/src/mechs/'+file,root).href);
