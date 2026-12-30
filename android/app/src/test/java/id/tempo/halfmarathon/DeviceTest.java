package id.tempo.halfmarathon;
import org.junit.Test;
import static org.junit.Assert.*;
public class DeviceTest {
    @Test public void cadenceAveragesRecentPeaksAndExpiresAtRest(){
        Cadence cadence=new Cadence();
        for(int i=0;i<14;i++){cadence.sample(i*400L,9.5);cadence.sample(i*400L+60,13);}
        assertEquals(150,cadence.at(5400));
        assertEquals(0,cadence.at(8000));
    }
    @Test public void readsEightAndSixteenBitHeartRate(){
        assertEquals(165,PulseCodec.read(new byte[]{0,(byte)165}));
        assertEquals(140,PulseCodec.read(new byte[]{1,(byte)140,0}));
    }
    @Test public void ignoresMissingContactAndInvalidPayload(){
        assertEquals(0,PulseCodec.read(new byte[]{4,98}));
        assertEquals(0,PulseCodec.read(new byte[]{1,88}));
        assertEquals(0,PulseCodec.read(new byte[]{1,0,1}));
        assertEquals(0,PulseCodec.read(null));
    }
    @Test public void remindersResumeWithoutRepeating(){
        assertEquals(1200000L,RunCoach.nextReminder(100L,20));
        assertEquals(2400000L,RunCoach.nextReminder(1200000L,20));
        assertEquals(Long.MAX_VALUE,RunCoach.nextReminder(1440000,0));
    }
}
