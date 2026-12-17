package com.kyntus.coprod_backend.service;

import com.kyntus.coprod_backend.domain.ImportKind;
import com.kyntus.coprod_backend.domain.FailurePorteur;
import com.kyntus.coprod_backend.dto.FailureAnalysisDto;
import com.kyntus.coprod_backend.dto.FailureCodeStatDto;
import com.kyntus.coprod_backend.dto.PorteurStatDto;
import com.kyntus.coprod_backend.dto.WeeklyFailureDto;
import com.kyntus.coprod_backend.entity.ImportBatch;
import com.kyntus.coprod_backend.repository.ImportBatchRepository;
import com.kyntus.coprod_backend.repository.InterventionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Analyse des échecs (cahier ATS / SFR) :
 *  1. Évolution hebdomadaire  : interventions, échecs, taux d'échec sur les N dernières semaines
 *  2. Top codes échecs        : tableau croisé code x semaine + total + part
 *  3. Répartition par porteur : regroupement des codes par porteur
 */
@Service
@RequiredArgsConstructor
public class FailureAnalysisService {

    public static final int DEFAULT_WEEKS = 2;
    private static final int MAX_WEEKS = 53;
    private static final int TOP_CODES = 9;

    private final ImportBatchRepository importBatchRepository;
    private final InterventionRepository interventionRepository;

    @Transactional(readOnly = true)
    public FailureAnalysisDto analyse(Long batchId, String region, String type, Integer weeks,
                                      List<Integer> semainesDemandees, String societe) {
        String normRegion = normalizeFilter(region);
        String normType = normalizeFilter(type);
        String normSociete = normalizeFilter(societe);
        int nbWeeks = weeks == null ? DEFAULT_WEEKS : Math.max(1, Math.min(MAX_WEEKS, weeks));
        Set<Integer> customWeeks = semainesDemandees == null ? Set.of()
                : semainesDemandees.stream().filter(Objects::nonNull).collect(Collectors.toSet());

        ImportBatch batch = resolveBatch(batchId);
        if (batch == null) {
            return empty(normRegion, normType, normSociete);
        }

        List<String> societes = interventionRepository.findDistinctSocietes(batch.getId(), normRegion, normType);

        // 1. Évolution hebdomadaire -> semaines choisies, sinon les N dernières semaines présentes
        List<InterventionRepository.WeeklyFailureProjection> allWeeks =
                interventionRepository.getWeeklyFailures(batch.getId(), normRegion, normType, normSociete);
        List<Integer> disponibles = allWeeks.stream().map(InterventionRepository.WeeklyFailureProjection::getSemaine).toList();

        List<InterventionRepository.WeeklyFailureProjection> selected = customWeeks.isEmpty()
                ? allWeeks.subList(Math.max(0, allWeeks.size() - nbWeeks), allWeeks.size())
                : allWeeks.stream().filter(w -> customWeeks.contains(w.getSemaine())).toList();

        if (selected.isEmpty()) {
            FailureAnalysisDto dto = empty(normRegion, normType, normSociete);
            dto.setBatchId(batch.getId());
            dto.setFileName(batch.getFileName());
            dto.setUploadedAt(batch.getUploadedAt());
            dto.setSemainesDisponibles(disponibles);
            dto.setSocietesDisponibles(societes);
            return dto;
        }

        List<Integer> semaines = selected.stream().map(InterventionRepository.WeeklyFailureProjection::getSemaine).toList();
        long totalInterventions = 0L;
        long totalEchecs = 0L;
        List<WeeklyFailureDto> weekly = new ArrayList<>();
        for (InterventionRepository.WeeklyFailureProjection w : selected) {
            long inter = nz(w.getInterventions());
            long ech = nz(w.getEchecs());
            totalInterventions += inter;
            totalEchecs += ech;
            weekly.add(WeeklyFailureDto.builder()
                    .semaine(w.getSemaine())
                    .label("S" + w.getSemaine())
                    .interventions(inter)
                    .echecs(ech)
                    .tauxEchec(pct(ech, inter))
                    .build());
        }

        Double delta = weekly.size() >= 2
                ? round1(weekly.get(weekly.size() - 1).getTauxEchec() - weekly.get(0).getTauxEchec())
                : null;

        // 2. Codes échecs par semaine
        Map<Integer, Integer> weekIndex = new HashMap<>();
        for (int i = 0; i < semaines.size(); i++) {
            weekIndex.put(semaines.get(i), i);
        }

        Map<String, long[]> countsByCode = new LinkedHashMap<>();
        Map<String, Map<String, Long>> libellesByCode = new HashMap<>();

        List<InterventionRepository.FailureCodeProjection> rows = interventionRepository.getFailureCodes(
                batch.getId(), normRegion, normType, normSociete, semaines);

        for (InterventionRepository.FailureCodeProjection r : rows) {
            Integer idx = weekIndex.get(r.getSemaine());
            if (idx == null) {
                continue;
            }
            String codeKey = FailurePorteur.resolveCodeKey(r.getMotifEchec(), r.getEchecNiveau1(), r.getEchecNiveau2());
            long n = nz(r.getTotal());
            countsByCode.computeIfAbsent(codeKey, k -> new long[semaines.size()])[idx] += n;

            String libelle = cleanLibelle(r.getEchecNiveau2());
            if (libelle != null) {
                libellesByCode.computeIfAbsent(codeKey, k -> new HashMap<>()).merge(libelle, n, Long::sum);
            }
        }

        long codesTotal = countsByCode.values().stream().mapToLong(FailureAnalysisService::sum).sum();

        List<Map.Entry<String, long[]>> sorted = new ArrayList<>(countsByCode.entrySet());
        sorted.sort(Comparator.<Map.Entry<String, long[]>>comparingLong(e -> sum(e.getValue())).reversed()
                .thenComparing(Map.Entry::getKey));

        List<FailureCodeStatDto> topCodes = new ArrayList<>();
        List<FailureCodeStatDto> detailCodes = new ArrayList<>();
        long[] autres = new long[semaines.size()];
        List<String> autresCodes = new ArrayList<>();

        for (int i = 0; i < sorted.size(); i++) {
            String codeKey = sorted.get(i).getKey();
            long[] counts = sorted.get(i).getValue();
            long total = sum(counts);
            FailureCodeStatDto stat = FailureCodeStatDto.builder()
                    .code(codeKey)
                    .label(FailurePorteur.displayLabel(codeKey))
                    .libelle(mostFrequent(libellesByCode.get(codeKey)))
                    .porteur(FailurePorteur.fromCodeKey(codeKey).getLabel())
                    .parSemaine(toList(counts))
                    .total(total)
                    .part(pct(total, codesTotal))
                    .autres(false)
                    .codesInclus(List.of())
                    .build();
            detailCodes.add(stat);

            boolean intoAutres = i >= TOP_CODES && sorted.size() > TOP_CODES + 1;
            if (intoAutres) {
                for (int w = 0; w < counts.length; w++) {
                    autres[w] += counts[w];
                }
                autresCodes.add(stat.getLabel());
            } else {
                topCodes.add(stat);
            }
        }

        if (!autresCodes.isEmpty()) {
            long total = sum(autres);
            topCodes.add(FailureCodeStatDto.builder()
                    .code("AUTRES")
                    .label("AUTRES")
                    .libelle(autresCodes.size() + " codes regroupés")
                    .porteur(null)
                    .parSemaine(toList(autres))
                    .total(total)
                    .part(pct(total, codesTotal))
                    .autres(true)
                    .codesInclus(autresCodes)
                    .build());
        }

        // 3. Répartition par porteur
        Map<FailurePorteur, Long> byPorteur = new EnumMap<>(FailurePorteur.class);
        Map<FailurePorteur, List<String>> unknownCodes = new EnumMap<>(FailurePorteur.class);
        countsByCode.forEach((codeKey, counts) -> {
            FailurePorteur p = FailurePorteur.fromCodeKey(codeKey);
            byPorteur.merge(p, sum(counts), Long::sum);
            if (p == FailurePorteur.NON_CLASSE) {
                unknownCodes.computeIfAbsent(p, k -> new ArrayList<>()).add(codeKey);
            }
        });

        List<PorteurStatDto> porteurs = Arrays.stream(FailurePorteur.values())
                .filter(p -> p != FailurePorteur.NON_CLASSE || byPorteur.getOrDefault(p, 0L) > 0)
                .map(p -> {
                    long total = byPorteur.getOrDefault(p, 0L);
                    return PorteurStatDto.builder()
                            .porteur(p.name())
                            .label(p.getLabel())
                            .codes(p == FailurePorteur.NON_CLASSE ? unknownCodes.getOrDefault(p, List.of()) : p.getCodes())
                            .total(total)
                            .part(pct(total, codesTotal))
                            .build();
                })
                .sorted(Comparator.comparingLong(PorteurStatDto::getTotal).reversed())
                .toList();

        return FailureAnalysisDto.builder()
                .batchId(batch.getId())
                .fileName(batch.getFileName())
                .uploadedAt(batch.getUploadedAt())
                .region(normRegion != null ? normRegion : "ALL")
                .type(normType != null ? normType : "ALL")
                .societe(normSociete)
                .semaines(semaines)
                .semainesDisponibles(disponibles)
                .societesDisponibles(societes)
                .weekly(weekly)
                .totalInterventions(totalInterventions)
                .totalEchecs(totalEchecs)
                .tauxGlobal(pct(totalEchecs, totalInterventions))
                .deltaPoints(delta)
                .porteurs(porteurs)
                .topCodes(topCodes)
                .detailCodes(detailCodes)
                .build();
    }

    private ImportBatch resolveBatch(Long batchId) {
        if (batchId != null) {
            return importBatchRepository.findById(batchId)
                    .orElseThrow(() -> new IllegalArgumentException("Aucun import trouvé avec l'ID : " + batchId));
        }
        return importBatchRepository.findLatestByKind(ImportKind.ACTIVITE.name()).orElse(null);
    }

    private FailureAnalysisDto empty(String region, String type, String societe) {
        return FailureAnalysisDto.builder()
                .region(region != null ? region : "ALL")
                .type(type != null ? type : "ALL")
                .societe(societe)
                .semaines(Collections.emptyList())
                .semainesDisponibles(Collections.emptyList())
                .societesDisponibles(Collections.emptyList())
                .weekly(Collections.emptyList())
                .porteurs(Collections.emptyList())
                .topCodes(Collections.emptyList())
                .detailCodes(Collections.emptyList())
                .build();
    }

    /** "S1 - Client absent" -> "Client absent" */
    private static String cleanLibelle(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String s = raw.trim().replaceFirst("^[A-Za-z]\\d{1,2}\\s*[-–:]\\s*", "");
        return s.isBlank() ? null : s;
    }

    private static String mostFrequent(Map<String, Long> counts) {
        if (counts == null || counts.isEmpty()) {
            return null;
        }
        return Collections.max(counts.entrySet(), Map.Entry.comparingByValue()).getKey();
    }

    private static String normalizeFilter(String value) {
        if (value == null || value.isBlank() || "ALL".equalsIgnoreCase(value.trim())) {
            return null;
        }
        String decomposed = Normalizer.normalize(value.trim(), Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}", "").toUpperCase(Locale.ROOT);
    }

    private static List<Long> toList(long[] values) {
        return Arrays.stream(values).boxed().toList();
    }

    private static long sum(long[] values) {
        return Arrays.stream(values).sum();
    }

    private static long nz(Long value) {
        return value != null ? value : 0L;
    }

    private static double pct(long part, long total) {
        return total > 0 ? round1(part * 100.0 / total) : 0.0;
    }

    private static double round1(double value) {
        return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP).doubleValue();
    }
}
