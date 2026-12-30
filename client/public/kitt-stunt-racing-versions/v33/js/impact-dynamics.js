/* KITT arcade impact curves. No rendering, input, or physics-engine dependency. */
(() => {
    'use strict';
    const cap=(n,lo,hi)=>Math.max(lo,Math.min(hi,Number.isFinite(n)?n:lo));
    function severity(speed){
        return cap((speed-5)/23,0,1);
    }
    function railContact(normal,speed,turbo){
        if(!Number.isFinite(normal)||!Number.isFinite(speed)||normal<5.5)return null;
        const closing=Math.min(normal,Math.max(0,speed));
        if(closing<5.5)return null;
        const incidence=closing/Math.max(1,speed);
        // A shallow scrape at high speed is still a scrape, not a breakthrough.
        const breaks=Boolean(turbo && speed>=32 && closing>=15 && incidence>=.38);
        const k=cap((closing-4.5)/22,.075,1);
        const loss=cap(.8+19*k*k+(breaks?3.5:0),1,23);
        return {k,loss,breaks,cooldown:breaks?.38:k<.32?.34:.57};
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
        return cap(cap(prior,35,100)-Math.round(cap(loss,0,100)),35,100);
    }
    function flatHit(speed){
        const k=cap((speed+8)/59,.17,1);
        return {k,speed:speed*(.69-.16*k),dent:2.5+7*k};
    }
    function recovery({outside=false,inverted=0,y=0,speed=0,vertical=0,grounded=false,trying=false,stuck=0}){
        if(!Number.isFinite(y)||y<-75)return 'recover';
        if(inverted>2.9)return 'recover';
        if(inverted>1.1)return 'offer';
        if(outside&&(grounded||vertical<-3.5)&&speed<13)return 'offer';
        if(trying&&grounded&&speed<.85&&stuck>=3)return 'offer';
        return 'drive';
    }
    globalThis.RacerImpact=Object.freeze({severity,railContact,railBreak,trafficContact,crush,percent,flatHit,recovery});
})();
