export function hubContainsCredential(text:string){return /hf_[a-z0-9]{12,}|sk-or-v1-[a-z0-9]+|\bBearer\s+[a-z0-9_.-]{16,}|(?:password|пароль|api.?key|token|токен)\s*[:=]\s*\S{8,}/i.test(text);}
