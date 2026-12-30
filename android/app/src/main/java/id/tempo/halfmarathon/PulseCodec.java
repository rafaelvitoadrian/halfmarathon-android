package id.tempo.halfmarathon;
final class PulseCodec {
    static int read(byte[] packet){
        if(packet==null||packet.length<2)return 0;
        if((packet[0]&6)==4)return 0;
        int bpm=packet[1]&255;
        if((packet[0]&1)!=0){
            if(packet.length<3)return 0;
            bpm|=(packet[2]&255)<<8;
        }
        return bpm>=25 && bpm<=250?bpm:0;
    }
}
