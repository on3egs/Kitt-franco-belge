/* KITT arcade impact curves. No rendering, input, or physics-engine dependency. */
(() => {
    'use strict';
    const cap=(n,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(n)?n:lo));
    function severity(speed){
        return cap((speed-5)/23,0,1);
    }
    function railBreak(vx,vz,nx,nz){
        const len=Math.hypot(nx,nz);
        if(len<.001)return {x:vx,z:vz};
        nx/=len;nz/=len;
        const inward=Math.min(0,vx*nx+vz*nz);
        const tx=vx-inward*nx,tz=vz-inward*nz;
        // The glissière absorbs part of the closing component. Never add
        // energy by kicking the car on top of Cannon's solver result.
        return {x:.91*tx+.27*inward*nx,z:.91*tz+.27*inward*nz};
    }
    function trafficContact(vx,vz,otherX,otherZ,nx,nz) {
        const len=Math.hypot(nx,nz);
        if(len<.001)return null;
        nx/=len;nz/=len;
        const closing=Math.max(0,-((vx-otherX)*nx+(vz-otherZ)*nz));
        // Contacts moving apart (or a harmless side-by-side overlap) don't
        // drain health and can't grant a free boost.
        if(closing<2.8)return null;
        const k=cap((closing-2.8)/25,.09,1);
        const impulse=Math.min(6.6,closing*(.16+.125*k));
        return {k,closing,x:vx*(1-k*.19)+nx*impulse,z:vz*(1-k*.19)+nz*impulse};
    }
    function crush(prior,k,capDepth=.22){
        k=cap(k,0,1);
        return cap(prior+.055*k+.085*k*k,0,capDepth);
    }
    function percent(prior,loss){
        return cap(prior-Math.round(loss),35,100);
    }
    function flatHit(speed){
        const k=cap((speed+8)/59,.17,1);
        return {k,speed:speed*(.69-.16*k),dent:2.5+7*k};
    }
    globalThis.RacerImpact=Object.freeze({severity,railBreak,trafficContact,crush,percent,flatHit});
})();
