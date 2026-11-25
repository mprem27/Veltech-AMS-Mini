import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

const channel = MethodChannel('in.velstudents.veltechams/academic-reader');

void main() => runApp(MaterialApp(
  debugShowCheckedModeBanner: false,
  theme: ThemeData(colorSchemeSeed: const Color(0xff165b94), useMaterial3: true),
  home: const AcademicReader(),
));

class AcademicReader extends StatefulWidget {
  const AcademicReader({super.key});
  @override
  State<AcademicReader> createState() => _AcademicReaderState();
}

class _AcademicReaderState extends State<AcademicReader> {
  late final Future<Map<String, dynamic>> records = load();

  Future<Map<String, dynamic>> load() async {
    final source = await channel.invokeMethod<String>('read');
    if (source == null) throw StateError('Workspace closed');
    return jsonDecode(source) as Map<String, dynamic>;
  }

  @override
  Widget build(BuildContext context) {
    return DefaultTabController(length: 3, child: Scaffold(
      appBar: AppBar(title: const Text('Academic records'),
        leading: BackButton(onPressed: SystemNavigator.pop),
        bottom: const TabBar(tabs: [Tab(text: 'Attendance'), Tab(text: 'Results'), Tab(text: 'Classes')])),
      body: FutureBuilder<Map<String, dynamic>>(future: records, builder: (context, snapshot) {
        if (snapshot.hasError) return const Center(child: Text('Reopen your academic workspace to view saved records.'));
        final data = snapshot.data;
        if (data == null) return const Center(child: CircularProgressIndicator());
        return Column(children: [
          if ((data['verified'] as String? ?? '').isNotEmpty)
            Padding(padding: const EdgeInsets.all(12), child: Text('Last synced ${data['verified']}')),
          Expanded(child: TabBarView(children: [
            for (final key in ['attendance','results','classes']) RecordList(rows: data[key] as List? ?? const []),
          ])),
        ]);
      }),
    ));
  }
}

class RecordList extends StatelessWidget {
  const RecordList({super.key, required this.rows});
  final List<dynamic> rows;
  @override
  Widget build(BuildContext context) {
    if (rows.isEmpty) return const Center(child: Text('No records saved for this section.'));
    return ListView.separated(itemCount: rows.length,
      separatorBuilder: (_, index) => const Divider(height: 1),
      itemBuilder: (_, index) {
        final entry = rows[index] as Map;
        return ListTile(title: Text(entry['title'] as String), subtitle: Text(entry['detail'] as String));
      });
  }
}
