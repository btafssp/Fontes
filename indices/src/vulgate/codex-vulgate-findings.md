# Codex vulgate title numbers: Book 2, Book 11, and 10.57 to the end of Book 10

## Editions

Lyon 1604, the glossed folio Donahue used, was not accessible: the Harvard copy (nrs.harvard.edu, urn-3:HLS.Libr:3491475) returned 403. Two glossed editions close to it were read instead, both with the Accursian Gloss:

- **Book 2:** Venice 1574, *Codicis DN. Iustiniani ... Libri XII. Accursii commentariis ... illustrati*, Venetiis 1574 (the scan holds Books 1-9). Archive.org `bub_gb_Ol5_1dLT8CEC`. Title page leaf n4; gloss on the body pages.
- **Books 10-11:** Lyon 1627, *Volumen Legum Parvum, quod vocant. In quo haec insunt: Tres posteriores libri Codicis ... Cum commentariis Accursii*, Lugduni, sumptibus Iacobi Cardon & Petri Cauellat, 1627. Archive.org `bub_gb_6_xv5LS8Ua8C`. Title page leaf n0.

Lyon 1590 (heredes Honorati), used in the previous pass, is set aside: it is Gothofredus's edition with his own notes, without the Accursian Gloss. Its Book 2 result happens to agree with Venice 1574.

Neither edition is Lyon 1604. The results agree with what Donahue reports of Lyon 1604 for Book 10 (his footnote 15), but they cannot show that Lyon 1604 itself reads the same.

## (b) Cod. Book 2: settled in Venice 1574

The vulgate splits modern 2.7. After TIT. VII *De advocatis diversorum iudiciorum* (col. 275) comes a separate TIT. VIII *De advocatis diversorum iudicum* (col. 281). This title begins at CJ.2.7.20, *Suggestionem viri illustris comitis rerum privatarum et proconsulis Asiae*. Donahue, note 17, agrees on the place (some manuscripts begin a new title at CJ.2.7.20). So from modern 2.8 on the vulgate numbers are one higher:

- modern 2.8 *De advocatis fisci* = TIT. IX (col. 288)
- modern 2.9 *De errore advocatorum* = TIT. X (col. 289)
- last title, modern 2.58 *De iureiurando propter calumniam dando* = Tit. LIX (running head, cols. 445-446)

The alphabetical index of titles at the front (leaf n10) lists *aduocatis diuersorum iudiciorum* lib. 2 tit. 7, *aduocatis diuersorum iudicum* lib. 2 tit. 8, and *aduocatis fisci* lib. 2 tit. 9.

Krueger's parenthetical numbers (one higher from 2.8) agree. Donahue's note 17, that Lyon 1604 does not split 2.7, does not agree with Venice 1574. Whether Lyon 1604 differs is not checked. Titles 2.10-2.57 are entered as one higher, inferred from the checked points.

## (d) Cod. 10.57 to the end of Book 10: settled in Lyon 1627

col. 102:
- *De his qui non impletis stipendiis sacramento soluti sunt* TIT. LIV (= modern 10.55), one lower.
- *Quibus muneribus excusantur ii qui post impletam militiam vel advocationem ... et de privilegiis eorum, et de conductoribus vectigalium fisci* TIT. LV (= modern 10.56). The rubric includes *de conductoribus vectigalium fisci*.
- *De libertinis* TIT. LVI (= modern 10.58).
- *De infamibus* TIT. LVII (= modern 10.59).

col. 103: *De reis postulatis* TIT. LVIII (= modern 10.60). col. 120: *De argenti pretio quod thesauris infertur* TIT. LXXVI (= modern 10.78), the last title of Book 10.

So modern 10.57 *De conductoribus vectigalium fisci* has no separate vulgate title: it stands inside vulgate LV. From modern 10.58 to 10.78 the vulgate numbers are two lower. This matches Donahue's footnote 15 (modern 10.56 contains *de conductoribus vectigalium fisci*) and Krueger's second shift. Donahue's note that every title after the lost 10.31 is one lower holds only through modern 10.56. Titles 10.61-10.77 are entered as two lower, inferred.

The index of rubrics of the three last books (leaf n3) agrees: *de Libertinis* li. 10 ti. 56, *de Reis postulatis* lib. 10 tit. 58.

## (c) Cod. Book 11: settled in Lyon 1627

- col. 121: Book 11 opens with TIT. I *De naviculariis, seu naucleris publicas species transportantibus, et de tollenda lustralis auri collatione*. Modern 11.1 and 11.2 are one title.
- cols. 123-124: *De praediis et omnibus rebus naviculariorum* TIT. II (= modern 11.3); *De navibus non excusandis* TIT. III (= modern 11.4).
- col. 136: *De fabricensibus* TIT. IX (= modern 11.10).
- col. 227: *De cupressis ex luco Daphnensi vel Perseis per Aegyptum non excidendis vel vendendis* TIT. LXXVII (= modern 11.78), the last title of Book 11.

So from modern 11.3 to 11.78 the vulgate numbers are one lower, as Krueger's headings show. The other titles of Book 11 are entered as one lower, inferred. Isolated apparent differences, such as the OCR of Krueger for 11.34, "XXXIII (XXXIII)", are OCR noise; the neighbouring headings agree.

The index of rubrics agrees: *de Nauiculariis, seu naucleris* lib. 11 ti. 1; *de Praediis et omnibus rebus naviculariorum* lib. 11 ti. 2; *de Navibus non excusandis* lib. 11 ti. 3.

## Proposal for vulgate/build_vulgate.py

1. Book 2: show vulgate = modern + 1 from 2.8 to 2.58, and add vulgate VIII *De advocatis diversorum iudicum* as a vulgate-only title within modern 2.7. Name the witness (Venice 1574, glossed) and note that Donahue's note 17 says otherwise for Lyon 1604.
2. Book 10: 10.57 has no vulgate title of its own; link it to vulgate LV, whose rubric includes it. From 10.58 to 10.78 show vulgate = modern - 2.
3. Book 11: show 11.1 and 11.2 both as vulgate I. From 11.3 to 11.78 show vulgate = modern - 1.
4. In each case name the edition actually read, not Lyon 1604.
