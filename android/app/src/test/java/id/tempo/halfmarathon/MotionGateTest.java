package id.tempo.halfmarathon;
import org.junit.Test;
import static org.junit.Assert.*;
import static id.tempo.halfmarathon.MotionGate.Result.*;

public class MotionGateTest {
    @Test public void stationaryThenMoving() {
        MotionGate gate=new MotionGate();
        gate.update(0,0,5,true);
        for(int t=2;t<12;t+=2) assertEquals(STILL,gate.update(t*1000,1,5,true));
        assertEquals(STOP,gate.update(12000,1,5,true));
        assertTrue(gate.paused());
        assertEquals(HOLD,gate.update(14000,9,5,true));
        assertEquals(HOLD,gate.update(16000,1,5,true));
        assertEquals(HOLD,gate.update(18000,6,5,true));
        assertEquals(RESUME,gate.update(20000,9,5,true));
        assertFalse(gate.paused());
    }
    @Test public void missingAndUnreliableFixesDoNotPause() {
        MotionGate gate=new MotionGate();
        for(int t=0;t<30;t++) gate.update(t*11000L,0,10,true);
        for(int t=330;t<360;t++) gate.update(t*1000L,0,22,true);
        for(int t=360;t<420;t++) gate.update(t*1000L,0,3,false);
        assertFalse(gate.paused());
    }
    @Test public void slowWalkingIsMovement() {
        MotionGate gate=new MotionGate();
        for(int t=0;t<120;t+=2) gate.update(t*1000L,(t%8)*.9,4,true);
        assertFalse(gate.paused());
    }
}
