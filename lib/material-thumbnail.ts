export type ThumbnailMaterial={name:string;sha256?:string;image?:string|boolean;imageData?:string|null;url?:string;binary?:string|null;frames?:Array<{image:string}>|null};
/** Never add an external image fetch merely to show a local file preview. */
export function materialThumbnail(file:ThumbnailMaterial):string|null{
 const value=typeof file.image==='string'?file.image:file.imageData||file.frames?.[0]?.image||(file.image===true?file.url:undefined);
 return typeof value==='string'&&(/^data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+$/i.test(value)||/^blob:/.test(value))?value:null;
}
export function materialFileType(name:string){return (name.match(/\.([a-z0-9]{1,8})$/i)?.[1]??'FILE').toUpperCase();}
