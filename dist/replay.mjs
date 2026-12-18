import {swingPose} from './rhythm.mjs';

// Replay the recorded tempo from the top of the backswing. Hold a single
// instant at separation. The second camera reads the existing flight frames.
export function armReview({stamp,style,tapAt},elapsed){
 const first=.52*style.beat,at=4*(stamp-first),freeze=260;
 const after=Math.max(0,elapsed-at-freeze)*.00025;
 if(after>=.11)return null;
 const separated=elapsed>=at;
 const ms=separated?stamp:first+Math.max(0,elapsed)*.25;
 return {ms,after,separated,pose:swingPose(ms,style)+after*style.tempo,
  graded:separated||(Number.isFinite(tapAt)&&ms>=tapAt)};
}

export function boardReview({land,events}){
 const offset=Math.max(0,(land?.t??0)-.25);
 return {offset,idx:events.filter(e=>e.t<offset).length};
}
