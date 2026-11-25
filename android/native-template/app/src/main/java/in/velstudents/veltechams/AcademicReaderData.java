package in.velstudents.veltechams;

final class AcademicReaderData {
    private static String current;
    static synchronized void put(String value) { current = value; }
    static synchronized String take() {
        String value = current;
        current = null;
        return value;
    }
    private AcademicReaderData() {}
}
