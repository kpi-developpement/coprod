package com.kyntus.coprod_backend.service;

import com.kyntus.coprod_backend.domain.ImportKind;
import com.kyntus.coprod_backend.domain.StockTranche;
import com.kyntus.coprod_backend.dto.*;
import com.kyntus.coprod_backend.entity.ImportBatch;
import com.kyntus.coprod_backend.entity.StockSituation;
import com.kyntus.coprod_backend.repository.ImportBatchRepository;
import com.kyntus.coprod_backend.repository.InterventionRepository;
import com.kyntus.coprod_backend.repository.InterventionRepository.StockHistoryProjection;
import com.kyntus.coprod_backend.repository.InterventionRepository.StockRowProjection;
import com.kyntus.coprod_backend.repository.StockSituationRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.IsoFields;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Indicateurs « Suivi hebdomadaire des non clos » calculés sur un export Stock non clos :
 * stock, RACC / SAV, ancienneté &gt;15 j et &gt;30 j, tranches d'ancienneté, détail des dossiers
 * &gt;30 j / &gt;60 j avec leur situation, et historique des injections.
 */
@Service
@RequiredArgsConstructor
public class StockService {

    private static final int MAX_DOSSIERS = 500;
    private static final int MAX_HISTORY = 26;
    private static final String STATUT_INCONNU = "NON RENSEIGNÉ";
    private static final List<StockTranche> TRANCHES_DATEES = List.of(
            StockTranche.LT5, StockTranche.GT5, StockTranche.GT15, StockTranche.GT30, StockTranche.GT60);

    private final ImportBatchRepository importBatchRepository;
    private final InterventionRepository interventionRepository;
    private final StockSituationRepository situationRepository;

    @Transactional(readOnly = true)
    public StockAnalysisDto analyse(Long batchId, String regionParam, String typeParam,
                                    String societeParam, LocalDate dateRefParam) {
        String region = normalizeFilter(regionParam);
        String type = normalizeFilter(typeParam);
        String societe = normalizeFilter(societeParam);

        ImportBatch batch = resolveBatch(batchId);
        if (batch == null) {
            return empty(region, type, societe);
        }

        LocalDate defaultRef = defaultReference(batch);
        LocalDate ref = dateRefParam != null ? dateRefParam : defaultRef;

        List<StockRowProjection> all = interventionRepository.findStockRows(batch.getId(), region, type);
        List<String> societes = all.stream()
                .map(StockRowProjection::getSociete)
                .filter(Objects::nonNull)
                .distinct()
                .sorted()
                .toList();
        List<StockRowProjection> rows = societe == null
                ? all
                : all.stream().filter(r -> societe.equals(r.getSociete())).toList();

        // 1. Comptage par tranche × activité
        Map<StockTranche, long[]> byTranche = new EnumMap<>(StockTranche.class); // [racc, sav, autres]
        Map<String, Long> byStatut = new HashMap<>();
        List<Object[]> anciens = new ArrayList<>(); // [row, age, tranche]
        long racc = 0, sav = 0, autres = 0, sup15 = 0, sup30 = 0, sumAge = 0, dated = 0;

        for (StockRowProjection row : rows) {
            Integer age = StockTranche.ageInDays(row.getDateRdv(), ref);
            StockTranche tranche = StockTranche.ofAge(age);
            int activity = activityIndex(row.getType());
            byTranche.computeIfAbsent(tranche, t -> new long[3])[activity]++;
            if (activity == 0) racc++;
            else if (activity == 1) sav++;
            else autres++;

            if (age != null) {
                sumAge += age;
                dated++;
            }
            if (tranche.isOver15()) {
                sup15++;
                anciens.add(new Object[]{row, age, tranche});
            }
            if (tranche.isOver30()) sup30++;

            String statut = row.getStatut() != null ? row.getStatut() : STATUT_INCONNU;
            byStatut.merge(statut, 1L, Long::sum);
        }

        long total = rows.size();

        List<StockTrancheDto> tranches = new ArrayList<>();
        for (StockTranche t : TRANCHES_DATEES) {
            tranches.add(toTrancheDto(t, byTranche.get(t), total));
        }
        long sansDate = sumOf(byTranche.get(StockTranche.SANS_DATE));
        if (sansDate > 0) {
            tranches.add(toTrancheDto(StockTranche.SANS_DATE, byTranche.get(StockTranche.SANS_DATE), total));
        }

        long premieres = sumOf(byTranche.get(StockTranche.LT5)) + sumOf(byTranche.get(StockTranche.GT5));

        List<StockStatutDto> statuts = byStatut.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                .map(e -> StockStatutDto.builder()
                        .statut(e.getKey())
                        .total(e.getValue())
                        .part(pct(e.getValue(), total))
                        .build())
                .toList();

        // 2. Dossiers anciens (> 15 j), plus anciens d'abord, avec leur situation saisie
        anciens.sort(Comparator
                .comparing((Object[] o) -> (Integer) o[1], Comparator.reverseOrder())
                .thenComparing(o -> Objects.toString(((StockRowProjection) o[0]).getNumInter(), "")));
        List<Object[]> anciensLimites = anciens.size() > MAX_DOSSIERS ? anciens.subList(0, MAX_DOSSIERS) : anciens;

        Set<String> nums = anciensLimites.stream()
                .map(o -> ((StockRowProjection) o[0]).getNumInter())
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<String, StockSituation> situations = nums.isEmpty()
                ? Map.of()
                : situationRepository.findAllById(nums).stream()
                        .collect(Collectors.toMap(StockSituation::getNumInter, Function.identity()));

        List<StockDossierDto> dossiers = anciensLimites.stream().map(o -> {
            StockRowProjection r = (StockRowProjection) o[0];
            StockSituation s = r.getNumInter() != null ? situations.get(r.getNumInter()) : null;
            return StockDossierDto.builder()
                    .numInter(r.getNumInter())
                    .type(r.getType())
                    .region(r.getRegion())
                    .statut(r.getStatut())
                    .societe(r.getSociete())
                    .technicien(r.getTechnicien())
                    .dateRdv(r.getDateRdv())
                    .anciennete((Integer) o[1])
                    .tranche(((StockTranche) o[2]).name())
                    .commentaire(r.getCommentaire())
                    .situation(s != null ? s.getSituation() : null)
                    .situationMaj(s != null ? s.getUpdatedAt() : null)
                    .build();
        }).toList();

        // 3. Historique des injections (même filtres)
        List<StockSnapshotDto> historique = buildHistory(batch, ref, region, type, societe);
        Double backlogMoyen = historique.size() >= 2
                ? round1(historique.stream().mapToLong(StockSnapshotDto::getTotal).average().orElse(0))
                : null;
        Long deltaPrecedent = null;
        for (int i = 1; i < historique.size(); i++) {
            if (historique.get(i).isCourant()) {
                deltaPrecedent = historique.get(i).getTotal() - historique.get(i - 1).getTotal();
            }
        }

        return StockAnalysisDto.builder()
                .batchId(batch.getId())
                .fileName(batch.getFileName())
                .uploadedAt(batch.getUploadedAt())
                .exportDate(batch.getExportDate())
                .dateReference(ref)
                .dateReferenceDefaut(defaultRef)
                .region(region != null ? region : "ALL")
                .type(type != null ? type : "ALL")
                .societe(societe)
                .societesDisponibles(societes)
                .totalStock(total)
                .totalRacc(racc)
                .totalSav(sav)
                .totalAutres(autres)
                .partRacc(pct(racc, total))
                .partSav(pct(sav, total))
                .ancienneteSup15(sup15)
                .partSup15(pct(sup15, total))
                .ancienneteSup30(sup30)
                .partSup30(pct(sup30, total))
                .sansDate(sansDate)
                .premieresTranches(premieres)
                .partPremieresTranches(pct(premieres, total))
                .ancienneteMoyenne(dated > 0 ? round1((double) sumAge / dated) : null)
                .tranches(tranches)
                .statuts(statuts)
                .dossiers(dossiers)
                .historique(historique)
                .backlogMoyen(backlogMoyen)
                .deltaPrecedent(deltaPrecedent)
                .build();
    }

    @Transactional
    public StockSituationDto saveSituation(String numInterParam, String situationParam) {
        String numInter = numInterParam == null ? "" : numInterParam.trim();
        if (!numInter.matches("[A-Za-z0-9_.\\-]{1,50}")) {
            throw new IllegalArgumentException("Numéro d'intervention invalide : " + numInterParam);
        }
        String text = situationParam == null ? "" : situationParam.replaceAll("\\s+", " ").trim();
        if (text.length() > 500) {
            text = text.substring(0, 500);
        }
        if (text.isEmpty()) {
            situationRepository.deleteById(numInter);
            return StockSituationDto.builder().numInter(numInter).build();
        }
        StockSituation saved = situationRepository.save(StockSituation.builder()
                .numInter(numInter)
                .situation(text)
                .updatedAt(LocalDateTime.now())
                .build());
        return StockSituationDto.builder()
                .numInter(saved.getNumInter())
                .situation(saved.getSituation())
                .updatedAt(saved.getUpdatedAt())
                .build();
    }

    private List<StockSnapshotDto> buildHistory(ImportBatch current, LocalDate currentRef,
                                                String region, String type, String societe) {
        // Une injection par date repère (la plus récente si le même export a été injecté deux fois)
        TreeMap<LocalDate, ImportBatch> byRef = new TreeMap<>();
        byRef.put(currentRef, current);
        for (ImportBatch b : importBatchRepository.findAllByKind(ImportKind.STOCK_NON_CLOS.name())) {
            if (b.getId().equals(current.getId())) continue;
            byRef.putIfAbsent(defaultReference(b), b);
        }
        while (byRef.size() > MAX_HISTORY) {
            LocalDate first = byRef.firstKey();
            if (byRef.get(first).getId().equals(current.getId())) break;
            byRef.pollFirstEntry();
        }

        Map<Long, LocalDate> refByBatch = new HashMap<>();
        byRef.forEach((d, b) -> refByBatch.put(b.getId(), d));

        Map<Long, long[]> counts = new HashMap<>(); // [total, racc, sav, sup15, sup30]
        List<StockHistoryProjection> rows = interventionRepository.getStockHistory(
                new ArrayList<>(refByBatch.keySet()), region, type, societe);
        for (StockHistoryProjection r : rows) {
            long n = r.getTotal() != null ? r.getTotal() : 0;
            long[] c = counts.computeIfAbsent(r.getBatchId(), k -> new long[5]);
            StockTranche t = StockTranche.of(r.getDateRdv(), refByBatch.get(r.getBatchId()));
            c[0] += n;
            int activity = activityIndex(r.getType());
            if (activity == 0) c[1] += n;
            if (activity == 1) c[2] += n;
            if (t.isOver15()) c[3] += n;
            if (t.isOver30()) c[4] += n;
        }

        List<StockSnapshotDto> out = new ArrayList<>();
        byRef.forEach((d, b) -> {
            long[] c = counts.getOrDefault(b.getId(), new long[5]);
            int week = d.get(IsoFields.WEEK_OF_WEEK_BASED_YEAR);
            out.add(StockSnapshotDto.builder()
                    .batchId(b.getId())
                    .fileName(b.getFileName())
                    .dateReference(d)
                    .semaine(week)
                    .label("S" + week)
                    .total(c[0])
                    .racc(c[1])
                    .sav(c[2])
                    .sup15(c[3])
                    .sup30(c[4])
                    .courant(b.getId().equals(current.getId()))
                    .build());
        });
        return out;
    }

    private ImportBatch resolveBatch(Long batchId) {
        if (batchId != null) {
            return importBatchRepository.findById(batchId)
                    .orElseThrow(() -> new IllegalArgumentException("Aucun import trouvé avec l'ID : " + batchId));
        }
        return importBatchRepository.findLatestByKind(ImportKind.STOCK_NON_CLOS.name()).orElse(null);
    }

    private static LocalDate defaultReference(ImportBatch b) {
        return StockTranche.defaultReference(
                b.getExportDate(),
                b.getUploadedAt() != null ? b.getUploadedAt().toLocalDate() : null);
    }

    private static StockTrancheDto toTrancheDto(StockTranche t, long[] c, long total) {
        long[] v = c != null ? c : new long[3];
        long sum = v[0] + v[1] + v[2];
        return StockTrancheDto.builder()
                .code(t.name())
                .label(t.getLabel())
                .minJours(t.getMinJours())
                .maxJours(t.getMaxJours())
                .racc(v[0])
                .sav(v[1])
                .autres(v[2])
                .total(sum)
                .part(pct(sum, total))
                .build();
    }

    /** 0 = RACC, 1 = SAV, 2 = autre activité. */
    private static int activityIndex(String type) {
        if ("RACC".equals(type)) return 0;
        if ("SAV".equals(type)) return 1;
        return 2;
    }

    private static long sumOf(long[] c) {
        return c == null ? 0 : c[0] + c[1] + c[2];
    }

    private static double pct(long part, long total) {
        return total > 0 ? round1(part * 100.0 / total) : 0.0;
    }

    private static double round1(double v) {
        return BigDecimal.valueOf(v).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }

    private static String normalizeFilter(String value) {
        if (value == null || value.isBlank() || "ALL".equalsIgnoreCase(value.trim())) {
            return null;
        }
        String decomposed = Normalizer.normalize(value.trim(), Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}", "").replaceAll("\\s+", " ").toUpperCase(Locale.ROOT);
    }

    private StockAnalysisDto empty(String region, String type, String societe) {
        return StockAnalysisDto.builder()
                .region(region != null ? region : "ALL")
                .type(type != null ? type : "ALL")
                .societe(societe)
                .societesDisponibles(List.of())
                .tranches(TRANCHES_DATEES.stream().map(t -> toTrancheDto(t, null, 0)).toList())
                .statuts(List.of())
                .dossiers(List.of())
                .historique(List.of())
                .build();
    }
}
