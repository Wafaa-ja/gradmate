import { create } from 'zustand'
export const useStadiumView = create<{open: boolean; zone: string|null; show:(zone?:string)=>void; close:()=>void}>(set=>({
  open:false, zone:null, show:(zone)=>set({open:true,zone:zone??null}), close:()=>set({open:false}),
}))
