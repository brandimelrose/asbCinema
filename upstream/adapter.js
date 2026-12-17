// asbCinema 2026-12-17. Derived from asbplayer v1.24.0, AGPL-3.0-or-later.
// Uses upstream SubtitleCollection. Replaces @flatten-js/interval-tree with a
// small sorted static interval index. See ../upstream for editable sources.
(()=>{
class IntervalTree {
    entries = [];
    insert([low,high],value) {
        const prev=this.entries.at(-1);
        if(prev && prev.low>low) throw Error('字幕未排序');
        this.entries.push({low,high,value,max:Math.max(prev?.max??-Infinity,high)});
    }
    search([from,to],map=v=>v) {
        const a=this.entries, out=[];
        let i=0,j=a.length;
        while(i<j) {const mid=(i+j)>>1; if(a[mid].low<=to)i=mid+1;else j=mid}
        while(i>0 && a[--i].max>=from) if(a[i].high>=from)out.push(map(a[i].value,a[i]));
        return out.reverse();
    }
}
/* COLLECTION */

// Adapted from common/app/components/Player.tsx subtitleOffsetUpdate.
// Store immutable source times, even if the adjusted times are negative.
const subtitleOffsetUpdate=(offset,subtitles)=>subtitles.map((subtitle,index)=>({
    ...subtitle, start:subtitle.originalStart+offset, end:subtitle.originalEnd+offset,index
}));
class Timeline {
    constructor(source) {
        this.source=source.slice().sort((a,b)=>a.originalStart-b.originalStart);
        this.history=[];
        this.collection=new SubtitleCollection({});
        this.set(0,false);
    }
    set(ms,remember=true) {
        ms=Math.round(ms);
        if(!Number.isSafeInteger(ms)||ms===this.offset)return;
        if(remember) {
            this.history.push(this.offset);
            if(this.history.length>100)this.history.shift();
        }
        this.offset=ms;
        this.rows=subtitleOffsetUpdate(ms,this.source);
        this.collection.setSubtitles(this.rows);
    }
    align(i,videoMs){this.set(videoMs-this.source[i].originalStart)}
    undo(){if(this.history.length)this.set(this.history.pop(),false)}
    at(ms){return this.collection.subtitlesAt(Math.floor(ms)).showing}
    near(ms) {
        let a=0,b=this.rows.length;
        while(a<b){const m=(a+b)>>1;if(this.rows[m].start<=ms)a=m+1;else b=m}
        return Math.max(0,a-1);
    }
    find(q){
        const needle=q.trim().toLowerCase();
        return needle ? this.rows.filter(s=>s.text.toLowerCase().includes(needle)).map(s=>s.index) : [];
    }
}
globalThis.asbTime={Timeline};
})();
