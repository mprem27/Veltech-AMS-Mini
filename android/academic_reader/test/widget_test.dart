import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:academic_reader/main.dart';

void main() {
  testWidgets('stored rows and empty sections are readable offline', (tester) async {
    await tester.pumpWidget(const MaterialApp(home: Scaffold(body: RecordList(rows: [
      {'title':'Mathematics','detail':'Grade A'}
    ]))));
    expect(find.text('Mathematics'), findsOneWidget);
    expect(find.text('Grade A'), findsOneWidget);
    await tester.pumpWidget(const MaterialApp(home: Scaffold(body: RecordList(rows: []))));
    expect(find.text('No records saved for this section.'), findsOneWidget);
  });
}
