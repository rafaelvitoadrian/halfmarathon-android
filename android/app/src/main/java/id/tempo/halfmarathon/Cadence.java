package id.tempo.halfmarathon;

// A phone accelerometer provides an estimate, not an authoritative step count.
final class Cadence {
    private final long[] peaks=new long[12];
    private int n;
    private boolean high;
    void sample(long millis,double acceleration) {
        if(acceleration<10.3){high=false;return;}
        if(high||acceleration<12.0)return;
        high=true;
        if(n>0){
            long gap=millis-peaks[(n-1)%12];
            if(gap<230)return;
            if(gap>1200)n=0;
        }
        peaks[n++%12]=millis;
    }
    int at(long millis) {
        if(n<6||millis-peaks[(n-1)%12]>1800)return 0;
        int count=Math.min(n,12);
        long duration=peaks[(n-1)%12]-peaks[(n-count)%12];
        return duration<=0?0:(int)Math.round((count-1)*60000.0/duration);
    }
}
