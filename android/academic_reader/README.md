# Android academic reader

The native Android shell opens this Flutter screen from Academics. It groups attendance, result and timetable records from the current student's workspace. The same screen works with the authorized encrypted offline snapshot. The reader receives a summary through a private platform channel and discards it on close. The existing academic pages provide individual course and assessment details.

Build the preview from the project root with `scripts/android-preview.ps1`. Install Flutter 3.50.1, JDK 21 and the Android SDK first. The module uses the original host package ID for installation. Run `flutter test` in this directory for the widget regression test.
