"use client";
import { UniversalEditor } from "./master-editor.client";

// Legacy entry point: always use the same complete 20-point template.
export function VariantEditor({userId}:{userId:string}){
 return <UniversalEditor mode="edit" userId={userId}/>;
}
