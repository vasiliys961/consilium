/** Browser-memory consent only. One explicit panel approval binds to one recording or file. */
export class AudioConsentScopes {
  private tickets=new Map<string,{until:number;scope:string|null}>();
  private scopes=new Map<string,number>();
  private ttl:number;
  constructor(ttl=60*60*1000) {this.ttl=ttl;}
  grant(ticket:string,now=Date.now()) { if(!this.tickets.has(ticket))this.tickets.set(ticket,{until:now+this.ttl,scope:null}); }
  claim(ticket:string,scope:string,now=Date.now()) {
    const entry=this.tickets.get(ticket);
    if(!entry || entry.until<=now || (entry.scope!==null && entry.scope!==scope))return false;
    entry.scope=scope;this.scopes.set(scope,entry.until);return true;
  }
  approve(scope:string,now=Date.now()) {this.scopes.set(scope,now+this.ttl);}
  allowed(scope:string,now=Date.now()) {return (this.scopes.get(scope)??0)>now;}
  revoke(ticket:string) {const entry=this.tickets.get(ticket);if(entry?.scope)this.scopes.delete(entry.scope);this.tickets.delete(ticket);}
  revokeScope(scope:string) {this.scopes.delete(scope);for(const [ticket,entry] of this.tickets)if(entry.scope===scope)this.tickets.delete(ticket);}
  clear() {this.tickets.clear();this.scopes.clear();}
}
