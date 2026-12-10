---
title: "個人開発してるFlutterアプリでどの層で何をテストするか決める"
description: "個人開発しているFlutterアプリで、テストをどの層で何を確かめるか決めた方針を紹介します"
tags: ["Flutter", "Dart", "テスト"]
pubDate: "2026/12/10"
eyeCatchImg: "./assets/20261209120000.png"
eyeCatchAlt: "記事タイトルと、ドメイン・フェイクを使うテスト・ゴールデン・E2E・実機確認を下から積んだテストのピラミッド"
---

砂場活動で、マルシェや委託販売で手づくりのパンや焼き菓子を売る人向けに、食品表示ラベルを作って印刷するアプリを作っています。Flutter製で、AndroidとiOSで公開しています。

いまテストファイルが152あって、そのうちホストで回しているのが139ファイル・約1,450ケース、ゴールデンテストの正解画像が30枚、E2Eが3本です（2026年12月時点）。全部を同じようにテストしているわけではなくて、層ごとにここで確かめること、確かめないことを決めているので、その話を書きます。

作れるラベルはこんな感じです。これは後で出てくるゴールデンテストの正解画像をそのまま持ってきました。

![食パンの食品表示ラベル。名称、原材料名、内容量、消費期限、保存方法、製造者が表になっている](./assets/20261209120100.png)

# 間違えると困るのはラベルの中身

食品表示には細かい書き方の決まりがあります。たとえばアレルゲンの一括表示は、消費者庁の記載例だと括弧の直前に「、」を置いています。

```
正: 小麦粉、砂糖、(一部に小麦・乳成分を含む)
誤: 小麦粉、砂糖(一部に小麦・乳成分を含む)
```

「、」が無いと括弧の中身が最後の原材料だけの表示に見えてしまうので、実務でも指摘されるところです。ほかにも乳は「乳成分」と書くとか、文字は原則8pt以上とか細かい決まりがけっこうあります。

なので、このアプリで大事なのは次の2つです。

- 決まりどおりの文字列を作れるか
- その文字列が用紙の枠からはみ出さずに、決まった大きさで印刷されるか

どちらも入力と出力がはっきりしていて、モックを使う理由があまりありません。テストの方針はここから決めました。

# コードの分け方

テストの前にコードの分け方の話です。`lib/`はFSD（Feature-Sliced Design）に揃えています。FSDはフロントエンドでよく使われている設計手法で、コードをレイヤーに分けます。公式には7つありますが、廃止予定のprocessesを除いた6つを使っています。

```
lib/
├─ app/        # MaterialApp、ルーティング、テーマ
├─ pages/      # 画面。商品一覧、印刷フロー、設定など12
├─ widgets/    # 複数の画面で使う部品。ラベルを描くProductLabelもここ
├─ features/   # 操作のまとまり。印刷、課金、CSV取り込みなど8
├─ entities/   # 業務の名詞。商品、用紙、プリンターなど8
└─ shared/     # Firestoreへの接続、Clock、Loggerなど
```

決まりは3つです。

- importは上のレイヤーから下のレイヤーへだけ
- 同じレイヤーのスライス同士はimportしない（`entities/product`と`entities/paper`とか）
- スライスの外からは公開ファイル`<slice>/<slice>.dart`だけを読む

スライスの中はさらに`domain/`と`data/`に分けています。`domain/`はFlutterにもFirestoreにも依存しない純Dartのコードで、`data/`はFirestoreや端末のファイル、OSのプラグインに触るコードです。

この決まりはDart公式のアナライザープラグインの仕組みで書いたlintでチェックしています。FSDまわりの4つのルールは他でも使えそうだったので、[`feature_sliced_lints`](https://pub.dev/packages/feature_sliced_lints)としてpub.devに公開しました。アプリではこう読み込んでいます。

```yaml
plugins:
  feature_sliced_lints:
    version: ^0.2.0
    diagnostics:
      fsd_layer_imports: true
      fsd_no_cross_slice: true
      fsd_public_api: true
      domain_purity: true
```

`domain_purity`は、`domain/`でimportしていいパッケージを設定ファイルに書いたものだけにするルールです。`domain/`でFlutterをimportするとCIで落ちるので、ドメイン層のテストはWidgetを立てずに書けます。

こう分けておくと、ファイルの置き場所で書くテストもだいたい決まります。

| コードの置き場所 | 主に書くテスト |
|---|---|
| `entities/*/domain`、`features/*/domain` | Widgetを立てないテスト |
| `features`のNotifierと`data/` | Firestoreのフェイクを使うテスト |
| `pages`の`*_screen.dart` | 画面のテスト。外側の境界だけ差し替える |
| `pages`の`*_view.dart` | 画面のゴールデン |
| `widgets/product_label` | ラベルのゴールデン |
| `data/`のうちOSやプラグインに触れる関数 | テストでは差し替え、本物はE2Eで通す |

`test/`も`lib/`と同じ構成にしていて、`lib/entities/product/domain/label_text.dart`のテストは`test/entities/product/domain/label_text_test.dart`です。

# テストの全体像

| 層 | 確かめること | どこで回すか |
|---|---|---|
| 実機での手動確認 | 給紙のズレ、実際に刷られる大きさ | リリース前のチェックリストで |
| E2E、Patrol | 本物のOSやプラグインとつながっているか | 手元で、決まったタイミングだけ |
| ゴールデン、ラベルと画面 | ラベルの文字の折り返しと行数、画面のレイアウト崩れ | PRごとにCIで、Linux arm64のDocker |
| Firestoreのフェイクを使うテスト | リポジトリ、Notifier、画面の状態遷移 | PRごとにCIで |
| ドメイン、純Dart | 表示文言、用紙にラベルを並べる座標、期限計算、判定ロジック | PRごとにCIで |

上にいくほど本数が少なくて、実行が遅くて、回す頻度も低い、よくあるテストピラミッドです。ここからは下の層から順に書いていきます。

# ドメイン層は文字列の完全一致で比べる

ドメイン層のコードはFlutterに依存しないので、Widgetを立てずにテストできて速いし、ケースをたくさん書けます。一番大事な表示文言のロジックもここにあります。

表示文言のテストは、できあがった文字列全体を完全一致で比べています。

```dart
test('(a) 添加物あり+アレルゲンあり: 括弧直前「、」を含む完全一致', () {
  const ingredients = [
    Ingredient(name: '小麦粉(国内製造)', weightOrder: 1, isAdditive: false, allergens: [Allergen.wheat]),
    Ingredient(name: '砂糖', weightOrder: 2, isAdditive: false),
    Ingredient(name: 'バター', weightOrder: 3, isAdditive: false, allergens: [Allergen.milk]),
    Ingredient(name: 'パン酵母', weightOrder: 4, isAdditive: false),
    Ingredient(name: '食塩', weightOrder: 5, isAdditive: false),
    Ingredient(name: '膨張剤', weightOrder: 6, isAdditive: true),
  ];

  final result = buildIngredientDisplay(ingredients);

  expect(result, '小麦粉(国内製造)、砂糖、バター、パン酵母、食塩/膨張剤、(一部に小麦・乳成分を含む)');
});
```

この`expect`1行で、重量順の並び、添加物の前の「/」、括弧の前の「、」、「乳成分」をまとめて見ています。仕様書の例文をそのまま写しているので、読めば何のテストかすぐ分かります。

## 時間がたつと落ちるテスト

アレルゲンの品目は、食品表示基準の改正や消費者庁の通知で変わることがあります。なのでアレルゲンのマスタと推定辞書に最終確認日を持たせて、そこから180日たったらCIが落ちるテストを置いています。

```dart
test('アレルゲン推定辞書の最終確認日が180日以内(CI鮮度チェック)', () {
  // NOTE: ここでの`DateTime.now()`直呼びは意図的。
  // …
  final Duration age = DateTime.now().difference(
    allergenDictionaryLastVerified,
  );

  expect(
    age.inDays,
    lessThan(180),
    reason: 'アレルゲン推定辞書'
        '(app/lib/entities/product/domain/allergen_dictionary.dart)'
        'の最終確認日(allergenDictionaryLastVerified)から180日以上'
        '経過しました。…',
  );
});
```

コードを何も変えていなくても半年たつと落ちるので、落ちたら最新の品目一覧を見直して確認日を更新します。`DateTime.now()`の直接呼び出しは`lib/`のコードではlintで禁止しています。テストはlintの対象外ですが、このテストはわざと今日の日付を使っているので、コメントに理由を書いています。

# テストダブルは4つだけ

テストは古典派寄りで、mockitoみたいなモックライブラリは使っていません。実物を組み合わせて動かして、最後の状態を見ます。

テストで本物の代わりに差し込むものは、まとめてテストダブルと呼ばれます。テスト間で使い回すテストダブルは、次の4つだけと決めています。

- `fake_cloud_firestore`はインメモリで動くFirestore（既製品）
- `FakePrintDriver`は印刷と共有に渡されたPDFのバイト列を記録する
- `FakeActionTracker`はユーザー操作の記録を受け取る
- `FakeLogger`はエラーと診断ログを受け取る

クラス名は`Fake〜`ですが、xUnit Test Patternsの分類でいうと、ちゃんと動く簡易な実装のフェイクは`fake_cloud_firestore`だけです。残りの3つは渡されたものを記録しておくスパイで、`FakePrintDriver`は失敗させる設定もあるのでスタブも兼ねています。

時刻は[`clock`](https://pub.dev/packages/clock)パッケージの`Clock`をProviderで渡していて、テストでは`Clock.fixed(...)`に差し替えるだけなので、専用のテストダブルは作っていません。

テストダブルを増やしたくなったら、まず境界の切り方を見直します。

差し替えは`storeOverrides`というヘルパー1か所にまとめていて、外側の境界だけを差し替えます。

```dart
List<Override> storeOverrides(
  FakeFirebaseFirestore firestore, {
  FakeLogger? logger,
  FakeActionTracker? actionTracker,
  NoticeFeedFetcher? noticeFeedFetcher,
  Directory? printerSettingsDir,
}) {
  return [
    firestoreProvider.overrideWithValue(firestore),
    uidProvider.overrideWith((ref) => ref.watch(testUidStateProvider)),
    loggerProvider.overrideWithValue(logger ?? FakeLogger()),
    actionTrackerProvider.overrideWithValue(
      actionTracker ?? FakeActionTracker(),
    ),
    // … 端末ローカルのファイル・お知らせの取得・画面遷移の窓口
  ];
}
```

ロガーや操作記録の差し替えをテストごとに書くと、書き忘れたテストだけ本物のFirebaseを触って落ちます。なので最初から`storeOverrides`に入れています。

## OSとの境界は関数で差し替える

プリンターをmDNSで探す、写真を選ぶ、IPP（ネットワーク越しにプリンターへ直接送る印刷の仕組み）で印刷を送る、みたいな処理はプラグインやOSを触るので、テストでは本物を動かせません。

プリンター探索で説明します。探索結果を画面の状態にまとめるのが`PrinterDiscoveryNotifier`で、実際の探索はbonsoirというプラグインがやっています。

よくあるのは、探索をインターフェースにして本番用とテスト用の実装を用意するやり方だと思います（このコードは説明用に書いたもので、リポジトリにはありません）。

```dart
abstract interface class PrinterScanner {
  Stream<PrinterScanEvent> scan();
}

final class BonsoirPrinterScanner implements PrinterScanner { /* 本番 */ }
final class FakePrinterScanner implements PrinterScanner { /* テスト用 */ }
```

でもNotifierがほしいのは、呼んだらイベントが流れてくることだけです。これだとクラスがメソッド1つを包んでいるだけになります。

なのでクラスは作らずに、関数の型だけ決めています。

```dart
typedef PrinterScan = Stream<PrinterScanEvent> Function();
```

本番ではProviderがプラグインを呼ぶ関数を返します。プラグインを触るのはこの関数を実装した1ファイルだけです。

```dart
final Provider<PrinterScan> printerScanProvider = Provider<PrinterScan>((ref) {
  final Logger logger = ref.watch(loggerProvider);
  return () => bonsoirPrinterScan(logger: logger);
});
```

Notifierは受け取った関数を呼ぶだけで、中身は知りません。

```dart
final PrinterScan scan = ref.watch(printerScanProvider);
_subscription = scan().listen(_onEvent);
```

テストでは同じ型の関数をその場で書いて渡します。

```dart
printerScanProvider.overrideWithValue(
  () => Stream<PrinterScanEvent>.fromIterable([
    const PrintersUpdated([_printerA]),
    const PrintersUpdated([_printerA, _printerB]),
    const ScanSettled(),
  ]),
),
```

## 関数だと振る舞いをテストに書ける

返す値を決めるだけなら、クラスでも関数でも大差ないです。`FakePrinterScanner([...])`みたいにコンストラクタで渡せば、クラスでもイベント列はテストに書けます。

差が出るのは、失敗させたい、終わらせたくない、渡されたものを記録したい、みたいに振る舞いを変えたいときです。

テストダブルをクラスで作ると、振る舞いを1つ足すたびに設定項目が1つ増えます。OSの印刷ダイアログの代わりをする`FakePrintDriver`はいまこうなっています。

```dart
class FakePrintDriver implements OsPrintDriver {
  bool throwOnPrint = false;
  bool throwOnShare = false;

  /// `printPdf`が返すFutureの完了値(既定`true`)。
  bool printResult = true;

  /// 非nullの場合、`printPdf`はこの[Completer]の`future`を返す
  /// (呼び出し側が明示的に`complete`/`completeError`するまで未完了のまま)。
  Completer<bool>? printJobCompleter;

  /// 非nullの場合、`printPdf`が返すFutureをこのエラーで完了させる
  Object? printFutureError;

  // … 記録用のリストと、共有の瞬間に呼ばれるフック
}
```

テストには`driver.throwOnPrint = true;`と書くだけなので、フラグ名だけだと、同期で例外が出るのか、エラーで終わるFutureが返るのかは分かりません（Futureのほうは別の`printFutureError`です）。実際この`FakePrintDriver`には`async`を付けちゃいけない理由を書いた長いコメントがあって、テストの前提がテストファイルの外にある状態です。

関数で差し替えると、振る舞いをそのままテストに書けます。写真の選択なら結果ごとに1行です。

```dart
pickProductPhotoProvider.overrideWithValue(
  (source) async => ProductPhotoPicked(bytes),
),
// アクセスを拒否されたケース
pickProductPhotoProvider.overrideWithValue(
  (source) async => ProductPhotoPickDenied(source),
),
```

IPPで印刷を送るテストだと、送られた文書を記録して、受理はすぐ返して、完了はテストが好きなタイミングで起こす、というのをその場で書いています。

```dart
ippPrintRunnerProvider.overrideWithValue(({
  required Uri endpoint,
  required IppDocument document,
  required String jobName,
  String? mediaSource,
}) {
  sent = document;                          // 送られた文書を記録
  return IppPrintHandle(
    accepted: Future<int>.value(3),         // すぐ受理。job-idは3
    settled: settled.future,                // 完了はテストが Completer で起こす
    progress: const Stream<IppJobStatus>.empty(),
  );
}),
```

テストダブルのクラスに設定項目が増えることもないし、何を試しているかはそのテストを読めば分かります。

探索を始めて5秒たったら`ScanSettled`を流して「見つからなかった」を確定させるタイマーは、本番の関数`bonsoirPrinterScan`の中に置きました。Notifierは届いたイベントを状態に反映するだけなので、テストでは`Timer`を扱わずにイベント列だけで全部の状態を作れます。そのかわりタイマー自体はユニットテストの外なので、実機で確かめています。

課金や認証みたいに操作が複数ある境界は、関数をレコード`(purchase: ..., restore: ..., ...)`に束ねて渡しています。

関数にしたきっかけは、テストダブルのクラスをこれ以上増やしたくなかったからでした。ただクロージャも本物の代わりなのは同じなので、テストダブルの数でいえば数え方を変えただけです。やってみて良かったのは、振る舞いをテストの中に書けることのほうでした。

# ゴールデンテストはラベルと画面で分ける

見た目の確認は、Flutter標準の`matchesGoldenFile`で画像を比べるゴールデンテストでやっています。ラベルと画面では見たいものが違うので、分けて本数も変えています。

## ラベルは12枚で厳密に比べる

ラベルで見たいのは、8ptの文字がどこで折り返して何行になるかです。長い原材料、アレルゲンの併記、文字の自動縮小、用紙の縦横比など、代表的なケースを実際の文字で描いて比べています。

ラベルは印刷物なので、端末の文字サイズや太字の設定が効いちゃダメです。これは外側で設定を変えて描いて、普通のケースと同じ正解画像と比べています。テスト名や画像名に出てくる`72224`は、A4に24面並んだラベル用紙の品番です。

```dart
testWidgets('72224: 端末のテキストスケール・太字設定が印刷物に混入しない', (WidgetTester tester) async {
  // 「サンプルの食パン」と同じ正解画像と比較する。外側の設定が1pxでも
  // 効いていれば一致しない。
  await expectLabelGolden(
    tester,
    '72224_shokupan',
    data: _data(_shokupan),
    widthMm: w,
    heightMm: h,
    outerMediaQuery: const MediaQueryData(
      textScaler: TextScaler.linear(1.3),
      boldText: true,
    ),
  );
});
```

ラベルはmm単位で組んでいます。`matchesGoldenFile`は論理px 1:1で画像にするので、そのままだと1mmが1pxのちっちゃい画像になります。なので共通の撮影用関数で、`FittedBox`で12px/mm（約305dpi）に拡大してから撮っています。

## 画面は1画面1本

画面で見たいのはレイアウト崩れです。端末サイズ2種類（360×800と412×915）と文字サイズの倍率2種類（1.0と1.3）の4通りを1枚の画像に並べて、1画面1本にしています。

```dart
/// 画面層の端末サイズ(論理px)。小さめのAndroid / 大きめのAndroid。
const List<Size> screenGoldenSizes = [Size(360, 800), Size(412, 915)];

/// 画面層のテキストスケール。
const List<double> screenGoldenTextScales = [1.0, 1.3];
```

## 撮るのはRiverpodを知らないViewだけ

画面のゴールデンを気軽に書けるのは、画面をContainer/Presentationalパターンで2つに分けているからです。

- Container（`*_screen.dart`）はRiverpodから状態を読んで表示する値を組み立てる。操作の記録と画面遷移もここ
- Presentational（`*_view.dart`）は値とコールバックを受け取って描くだけ。Riverpodも画面遷移も知らない。入力欄のコントローラみたいな見た目だけの状態は、`StatefulWidget`で持っているものもある

`pages`にはContainerとViewがそれぞれ27ずつあります。印刷を送ったあとに出る「プリンターに送りました」の画面だと、Containerが文言を作って、ボタンを押したときの処理をコールバックで渡しています。

```dart
final PrintSentCopy copy = printSentCopyFor(value);
return PrintSentView(
  heading: copy.heading,
  body: copy.body,
  indicator: copy.indicator,
  sheet: sheet,
  steps: printSentStepsFor(value),
  itemsLine: printSentItemsLine(items),
  sheetLine: sheetLine,
  onClose: () {
    ref
        .read(actionTrackerProvider)
        .record(
          const PrintSentDismissed(action: PrintSentDismissedAction.close),
        );
    closePrintFlow(context);
  },
  // …
);
```

ゴールデンテストはContainerを通さずに、Viewに値を直接渡します。

```dart
testWidgets('IPPで送ってインクが無いと分かったとき', (WidgetTester tester) async {
  await expectScreenGolden(
    tester,
    'print_sent_ipp_marker_empty',
    (_) => _view(PrintSentState.ippMarkerEmpty),
  );
});
```

`_view`はテストファイル内の関数で、`PrintSentView`に値を詰めて返すだけです。`ProviderScope`もFirestoreのフェイクも要りません。「IPPで送ったらインクが空だった」を実際の流れで再現しようとするとプリンターの応答を作り込まないといけないですが、Viewなら値を1つ選ぶだけです。

Viewのゴールデンは見た目だけを見ます。どのボタンで何が記録されてどこに遷移するかは、Containerを含めた画面のテストが`storeOverrides`の上で見ます。

この分け方も自作lintで守っています。`presentational_purity`は`*_view.dart`がRiverpod、Firestore、Analytics、Crashlyticsをimportしたら報告します。`container_location`は`ConsumerWidget`などを`*_screen.dart`や、フローの外枠の`*_shell.dart`、`lib/app/`以外に置いたら報告します。ViewがRiverpodの状態を読むようになると、`ProviderScope`なしではゴールデンが撮れなくなるからです。

## 比較はLinux arm64のDockerだけでやる

最初はMacで作った画像を正解にするつもりでしたが、文字のアンチエイリアスがOSで違うので、Macで作った画像はCIのLinuxと一致しません。

いまは生成も比較もLinux arm64のDockerコンテナの中だけでやっていて、CIも同じイメージを`ubuntu-24.04-arm`のランナーで動かしています。Apple SiliconのDockerはarm64をそのまま動かすので、MacでもCIでも同じ`flutter_tester`のバイナリが描画します。実際MacのDockerで作った17枚が、CIでそのまま一致しました。

```bash
app/tool/golden/run.sh            # 比較
app/tool/golden/run.sh --update   # 再生成(PNGをリポジトリへ書き戻す)
```

あと細かいところだと、テスト環境では明示的に読み込んだフォントしか使えないので、アイコンフォントを読み込み忘れるとアイコンが□（いわゆる豆腐）のまま正解画像になってしまいます。なので共通の初期化処理でMaterialIconsも読み込んで、見つからなければ例外で止めています。

それと、リポジトリは読み取り専用でマウントして、コンテナ内の作業コピーでテストしています。ホストに書き戻すのはPNGと差分画像だけです。

# E2Eはつながっているかだけ見る

ここまでのテストは外側の境界を全部差し替えているので、本物のOSやプラグインとのつなぎ込みは一度も通っていません。E2Eはそこだけを担当していて、[Patrol](https://patrol.leancode.co/)で書いています。見ているのはこの4つです。

- 起動の流れ（Firebaseの初期化、匿名認証、設定の読み込み）
- 実機で描画してラベルを画像にして、用紙にラベルを並べた（面付けした）PDFを作る流れ
- OSの印刷ダイアログが開くこと
- 共有シートが開くことと、共有の前に印刷履歴が書かれていること

本数は、毎日の印刷の流れ、それを機内モードでやるもの、PDFでの共有の3本だけです。機内モードのほうでは、FirestoreのSDKのオフライン保存が本物で動くかも見ています。分岐や文言、エラー表示は画面のテストに任せています。

```dart
patrolTest('空の状態から商品を1件登録し、OSの印刷ダイアログまで進める', ($) async {
  await launchAppAndStart($);
  await registerProduct($, _productName);
  await openImposition($, _productName);
  // 実機のエンジンで描画→ラベル画像化→面付けPDFを作ってからOSへ渡す。
  await $('印刷する').tap();

  await $.platform.mobile.waitUntilVisible(
    printDialog,
    timeout: const Duration(seconds: 30),
  );

  // キャンセルして戻ると印刷する画面に留まり、「プリンターに送りました」の画面は出ない。
  await $.platform.android.pressBack();
  await $('印刷する').waitUntilVisible();
  expect($('プリンターに送りました'), findsNothing);
});
```

Patrolにしたのは、Dartで書けてWidgetTesterと同じ仕組みのfinderやtapが使えて、OSの印刷ダイアログも操作できるからです。Maestroはアプリの外から操作するので課金みたいなアプリの中身を差し替えられないし、素の`integration_test`だと印刷ダイアログが開いたかを確かめられません。

アプリ内の要素は文言で探していますが、OSの印刷ダイアログはOSのバージョンや言語で文言が変わるので、パッケージ名で探しています。

```dart
const AndroidSelector printDialog = AndroidSelector(
  applicationPackage: 'com.android.printspooler',
);
```

FirebaseはAuthとFirestoreのエミュレータにつないでいます。本番のコードにエミュレータ用の分岐は入れていません。`main()`の中身を`runMainApp()`に切り出しておいて、テストではFirebaseを初期化してエミュレータにつないでから`runMainApp()`を呼んでいます。

```dart
Future<void> launchAppAndStart(PatrolIntegrationTester $) async {
  await Firebase.initializeApp(options: DefaultFirebaseOptions.currentPlatform);
  await FirebaseAuth.instance.useAuthEmulator(_emulatorHost, 9099);
  FirebaseFirestore.instance.useFirestoreEmulator(_emulatorHost, 8080);
  await app.runMainApp();
  await $('はじめる').tap();
}
```

E2EはCIでは回していません。CIのランナーでAndroidエミュレータとFirebaseエミュレータを両方立てると遅いし、同じコードでも結果がブレます。テストが安定する前にCIに載せると、落ちるたびにまずCI環境を調べるところから始めることになるので、印刷フロー、起動まわり、ネイティブの設定を変えたときと、リリース前に手元で回すことにしました。E2Eが壊れても自動では気づけないですが、そこは割り切っています。

# 自動化しないこと

実機で印刷して初めて分かったこともありました。手元のインクジェットプリンター（Canon TS6630）は、ページを約96.6%に縮めて印刷します。OSの印刷ダイアログから送っても、`print-scaling=none`（拡大縮小なし）を付けて直接送っても、プリンター側が既定の余白の内側に縮めてしまいます。A4にラベルを24面並べたシート（さっきの72224）だと、これだけで端のラベルが枠からはみ出します。

縮む率はプリンターに問い合わせた余白から`min((210-6.8)/210, (297-10)/297) = 96.63%`で計算できて、実測とも合いました。なので補正は入れましたが、紙に出た結果が合っているかは自動テストでは分かりません。

こういうのはリリース前のチェックリストに書いて、実際に測っています。

```markdown
- [x] 72224の横方向(左余白6.0mm・列ピッチ66.0mm)を実測する。…3列198mm・左右とも約6mmで一致
- [ ] 72224の縦方向(上余白12.9mm・行ピッチ33.9mm)を実測する。…
- [ ] 給紙ズレの確認(プリンター×用紙の組み合わせごと)
- [ ] E2E(`app/tool/e2e/run.sh`)がAndroidエミュレータで通る
```

自動テストが全部通っていても、紙での確認が残っているものはこのリストを見れば分かります。

# 型とlintとCIで守っていること

テストを書きやすくするための決まりのいくつかは、人が気をつけるんじゃなくて型とlintとCIでチェックしています。

## 型

結果に種類があるものは、例外や`bool`ではなく`sealed class`で返しています。写真の選択だと、選べた、閉じた、拒否された、失敗した、の4つです。

```dart
sealed class ProductPhotoPickResult {
  const ProductPhotoPickResult();
}

final class ProductPhotoPicked extends ProductPhotoPickResult { /* … */ }
final class ProductPhotoPickCancelled extends ProductPhotoPickResult { /* … */ }
final class ProductPhotoPickDenied extends ProductPhotoPickResult { /* … */ }
final class ProductPhotoPickFailed extends ProductPhotoPickResult { /* … */ }
```

呼び出し側は`switch`で受けます。`sealed class`の`switch`はDartが網羅しているかを見てくれるので、結果の種類を足したのに画面側で扱い忘れているとコンパイルが通りません。

```dart
switch (result) {
  case ProductPhotoPicked(:final bytes):
    notifier.setPhoto(bytes);
    // … 操作の記録
  case ProductPhotoPickCancelled():
    // 閉じただけなので何もしない
    break;
  // … 拒否されたらSnackBarで案内、失敗したらLoggerに記録
}
```

前の節で書いた関数での差し替えも、テストで返すのはこの型の値です。なのでテストで試すケースも、この4つから選ぶだけで漏れがありません。

ほかにも型まわりで決めていることがあります。

- 3つ以上に分かれる判断は`bool`や`int`で返さずに、データを伴うなら`sealed class`、伴わないなら`enum`にする。`lib/`には`sealed class`が21あります
- 分析イベントもカタログから生成した`sealed class UserAction`の子クラスなので、カタログに無いイベントは型がなくて送れません
- 外側の境界はtypedefの関数型やレコードで決めているので、テストで渡すクロージャも型が合わなければコンパイルが通りません
- 静的解析の設定で`strict-casts`・`strict-inference`・`strict-raw-types`を有効にして、`dynamic`がこっそり混ざらないようにしています
- 継承しないクラスは`final class`にしていて、修飾子の無いクラスは自作lintの`class_modifier_required`が報告します

## lintとCI

`lib/`のコードでは、`DateTime.now()`の直接呼び出しを自作lintの`no_direct_datetime_now`で禁止しています。時刻は必ずProviderで渡した`Clock`から取るので、時刻が絡むテストも固定の値で書けます。

分析イベントの型はYAMLのカタログから生成していて、CIで生成し直して`git diff --exit-code`で差分がないかを見ています。カタログを直したのに生成し忘れていたら、ここで落ちます。

```yaml
- name: 分析イベントカタログの再生成 + 生成し忘れ検出
  run: dart run tool/gen_analytics.dart && git diff --exit-code
```

ゴールデンには`@Tags(['golden'])`を付けて、普段のテストは`flutter test --exclude-tags golden`で回しています。ゴールデンを比べるのはDockerのジョブだけです。

# 決めたことは変わる

設計の判断と理由はADR（Architecture Decision Record）に残しています。テストについて最初に書いたADR-0005と今を比べると、3か所変わっていました。

| 最初の決定 | いま | 変えた理由 |
|---|---|---|
| テストダブルは手書き3つ（Clock・出力ドライバ・AnalyticsClient）と`fake_cloud_firestore`の4つ | 4つ。AnalyticsClientを`ActionTracker`に置き換えて`Logger`を足し、Clockは`clock`パッケージの`Clock.fixed`にした | ユーザー操作の記録と診断ログを別の系統に分けたため。時刻の固定は既製のパッケージで足りたため |
| 画面のゴールデンはalchemistで文字を矩形にする | 素の`matchesGoldenFile`で実際の文字を描く | Linuxのコンテナに固定すればOSの差が消え、矩形にする理由が無くなった |
| PRにラベルを付けるとCIがゴールデンを作り直す | 作らない。手元のDockerで更新する | 書き込み権限を持つワークフローを増やさずに済む |

変えるときは元のADRは書き換えずに新しいADRを足して、何を覆したかを新しいほうに書いています。新しいADRを読めば、なんで今の形になったのかが分かります。

# おわりに

層ごとに確かめることと確かめないことを決めておいたら、E2Eは3本で済んでいます。分岐や文言、エラー表示は画面のテストが、表示の決まりどおりの文字列はドメイン層のテストが受け持っているので、E2Eはつながっているかだけ見ればよくなりました。

最近は「決定的に動く」とか形式手法とかの話をよく見かけるようになった気がします。このアプリでやっていることもわりと近くて、入力が決まれば出力が決まるところを増やしています。表示文言は純Dartの関数なので同じ原材料を渡せば毎回同じ文字列が返ってくるし、時刻は`Clock`から取るのでテストを回した日に左右されないし、ゴールデンはLinux arm64のDockerに固定しているので、手元のMac（Apple Silicon）でもCIでも同じ画像になります。

そのうえで、どこに何を書くかは型と層とlintで決めています。`domain/`ではFlutterをimportできないし、`*_view.dart`はRiverpodやFirestoreをimportできないし、カタログに無い分析イベントは型がないので送れません。書く人が気をつけていなくても、置き場所を間違えたらCIが落ちます。

AIにコードを書いてもらうことが増えても、これは変わらず効くなーと思っています。AIは毎回ちょっとずつ違うコードを出してくるけど、型と層とlintがあれば外れたところはCIで止まるし、入力と出力が決まっているところは完全一致のテストで確かめられます。このリポジトリではテストの決まりを`.claude/rules/testing.md`にも書いていて、Claude Codeと自分が同じ決まりで書けるようにしています。書く人によってブレない環境を作っておくのは、人が書いてもAIが書いても同じように役に立つと思います。
