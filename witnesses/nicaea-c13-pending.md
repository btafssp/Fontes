# Nicaea I, can. 13 — sources still to complete

Resume from this file and from `witnesses/nicaea-c13-witnesses.md`. Verified Latin is already encoded in `tei/nicaea-c13/`. Do not add Gasparri (CICF): it was dropped as non-critical and superseded.

When a source is obtained, transcribe the Latin from the edition page, mark the locus VERIFIED, add or replace the TEI file, and update the witness list. Do not invent a page, column, or reading.

## 1. Strewe 1931 (Dionysiana I)

- **Why.** Best edition of Dionysiana I (Clavis wiki; Adolf Strewe, *Die Canonessammlung des Dionysius Exiguus in der ersten Redaktion*, Leipzig 1931, mainly Vat. Pal. lat. 577). De Gruyter DOI 10.1515/9783111323831. No access in the first pass.
- **What is needed.** A scan or copy of Strewe; the exact page (and any recension note) for Nicaea can. 13, incipit *De his qui ad exitum uitae ueniunt*.
- **Where to resume.** Compare Strewe with the Turner text already encoded in `tei/nicaea-c13/dion-i.xml` (Turner, EOMIA I.2, p. 267, *Interpretatio Dionysii I*). If they differ, substitute Strewe as the Dion I witness and keep Turner as a documented alternative or in the header. Check uOttawa and Saint Paul University before using any other stopgap. Do not use PL 67 without a further decision.

## 2. Martínez Díez–Rodríguez, Hispana vol. 3 (page)

- **Why.** Best edition of the Collectio Hispana. Gonzalo Martínez Díez and Félix Rodríguez, *La colección canónica Hispana*, vol. 3: *Concilios griegos y africanos*, Monumenta Hispaniae Sacra, Ser. can. 3, Madrid 1982. Volume identified from the Clavis wiki; the page for this canon was not seen.
- **What is needed.** That volume (scan or print); the page (and any apparatus) for Hispana Nicaea can. 12 (Clavis HO01.001.12), incipit *De his uero qui recedunt ex*, title in some MSS *De excommunicatis a saeculo exeuntibus*.
- **Where to resume.** Compare with the Turner *Interpretatio Isidori* already encoded in `tei/nicaea-c13/hisp.xml` (Turner, EOMIA I.2, pp. 219, 221). Record the M-D/R locus in the TEI `sourceDesc` and, if the wording differs, encode the M-D/R text as the Hispana witness.

## 3. Tripartita (Brett/Nowak), wording

- **Why.** Named as a significant pre-Gratian collection. Clavis IT02.01.012 (MS location F76VAB). Incipit/explicit and title match the Hispana form (*De his uero qui recedunt ex* … *probatio sit episcopi*; *De excommunicatis a seculo exeuntibus*). Present in `witnesses.xml` as unverified, with no text file.
- **What is needed.** The Brett/Nowak edition (in progress; Clavis wiki) or a manuscript/printed text of this canon, with page or folio.
- **Where to resume.** Encode a new `tei/nicaea-c13/trip.xml` from the edition page; move the witness from “unverified” to VERIFIED in the list and in `witnesses.xml`. Do not fill the text from the Hispana/Turner wording by conjecture, even though the incipit matches.

## 4. Burchard, *Decretum* 18.6

- **Why.** Clavis shows the canon: BU18.006 (MS location F147VAB). Inscription *Ex con. Niceno cap. 13*; incipit *De his qui ad exitum ueniunt* (Dionysiana type); explicit *oblatione dare debebit*. Editio Romana marginal: *Burc. l. 18. c. 6.* Present in `witnesses.xml` as unverified, with no text file.
- **What is needed.** An edition of Burchard 18.6 (confirm the best available edition in the Clavis wiki when resuming) or a sufficient scan, with page or folio.
- **Where to resume.** Encode `tei/nicaea-c13/burch.xml` from that page; update the lists. Do not reconstruct the text from Dionysiana or from the ER marginal alone.

## 5. Ivo, *Decretum* 15.31

- **Why.** Clavis ID15.031 (MS location F262VB–263RA). Inscription *Ex con. Niceno cap. 13*; same incipit type as Burchard. Editio Romana marginal: *Iuo p. 15. c. 31.* Present in `witnesses.xml` as unverified, with no text file.
- **What is needed.** Martin Brett’s working edition of Ivo’s *Decretum*, or another sufficient edition/scan, with the page or folio for 15.31.
- **Where to resume.** Encode `tei/nicaea-c13/ivod.xml` from that page; update the lists. Do not reconstruct the text from Burchard or Dionysiana.

## Already encoded (do not redo unless an edition above replaces the text)

Caec, Prisc, Dion I (Turner, pending Strewe), Dion II, Hisp (Turner, pending M-D/R page), GR-ER, GR-Fr, CIC17, CIC83, CCEO. GR1 checked and recorded as absent from the first recension.
