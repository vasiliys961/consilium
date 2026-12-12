export const END_REASONS=['manual','page_left','background','case_changed','connection_failed','signaling_timeout','signal_error','camera_ended','permission_denied'] as const;
export type EndReason=typeof END_REASONS[number];
export function endReason(value:unknown):EndReason{return END_REASONS.includes(value as EndReason)?value as EndReason:'manual';}
