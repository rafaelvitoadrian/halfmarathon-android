package id.tempo.halfmarathon;
import org.junit.Test;
import static org.junit.Assert.*;
public class DeviceTest {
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
