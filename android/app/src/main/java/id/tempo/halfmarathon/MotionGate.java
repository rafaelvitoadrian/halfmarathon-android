package id.tempo.halfmarathon;

/** Require consecutive, recent fixes. Silence from the sensor isn't a stop. */
final class MotionGate {
    enum Result { MOVING, STILL, STOP, HOLD, RESUME }
    private long previous = -1, stationary = -1;
    private double candidate;
    private boolean paused;
    boolean paused() { return paused; }

    Result update(long time, double displacement, double accuracy, boolean enabled) {
        boolean gap = previous < 0 || time-previous>7000 || time<=previous;
        previous=time;
        if (gap || accuracy>15 || !enabled) {
            stationary=-1;
            candidate=0;
            return paused ? Result.HOLD : Result.MOVING;
        }
        if (paused) {
            if (displacement>=Math.max(5,accuracy*.75)) {
                if (candidate>0 && displacement>=candidate+1) {
                    paused=false;
                    stationary=-1;
                    candidate=0;
                    return Result.RESUME;
                }
                candidate=displacement;
            } else candidate=0;
            return Result.HOLD;
        }
        if (displacement>=Math.max(4,accuracy*.45)) {
            stationary=-1;
            return Result.MOVING;
        }
        if (stationary<0) stationary=time;
        if (time-stationary>=10000) {
            paused=true;
            return Result.STOP;
        }
        return Result.STILL;
    }
}
