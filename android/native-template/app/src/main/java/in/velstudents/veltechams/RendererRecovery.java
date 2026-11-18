package in.velstudents.veltechams;

/** One automatic recovery per minute; a crashing document must not restart forever. */
public final class RendererRecovery {
    public static boolean permits(long now, long previous) {
        return now >= 0 && (previous < 0 || now >= previous && now - previous >= 60000);
    }
}
