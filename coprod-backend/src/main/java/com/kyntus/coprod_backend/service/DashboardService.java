package com.kyntus.coprod_backend.service;

import com.kyntus.coprod_backend.domain.ImportKind;
import com.kyntus.coprod_backend.dto.DashboardResponseDto;
import com.kyntus.coprod_backend.dto.KpiSummaryDto;
import com.kyntus.coprod_backend.dto.WeeklyStatDto;
import com.kyntus.coprod_backend.entity.ImportBatch;
import com.kyntus.coprod_backend.repository.ImportBatchRepository;
import com.kyntus.coprod_backend.repository.InterventionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.Collections;
import java.util.List;
import java.util.Locale;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private final ImportBatchRepository importBatchRepository;
    private final InterventionRepository interventionRepository;

    @Transactional(readOnly = true)
    public DashboardResponseDto getDashboardStats(Long batchId, String region, String type) {
        ImportBatch batch = resolveBatch(batchId);
        if (batch == null) {
            return emptyDashboard(region, type);
        }

        String normalizedRegion = normalizeFilter(region);
        String normalizedType = normalizeFilter(type);

        // 1. Agrégation globale (Volume Total, Volume OK, Max Semaine)
        InterventionRepository.GlobalAggregationProjection global =
                interventionRepository.getGlobalAggregation(batch.getId(), normalizedRegion, normalizedType);

        long volumeTotal = (global != null && global.getVolumeTotal() != null) ? global.getVolumeTotal() : 0L;
        long volumeOk = (global != null && global.getVolumeOk() != null) ? global.getVolumeOk() : 0L;
        Integer maxSemaine = (global != null) ? global.getMaxSemaine() : null;

        // 2. Agrégation hebdomadaire (S1 .. S43)
        List<InterventionRepository.WeeklyAggregationProjection> weeklyRaw =
                interventionRepository.getWeeklyAggregation(batch.getId(), normalizedRegion, normalizedType);

        long volumeMax = 0L;
        Integer semaineMax = null;

        List<WeeklyStatDto> weeklyEvolution = weeklyRaw.stream().map(w -> {
            long wTotal = w.getVolumeTotal() != null ? w.getVolumeTotal() : 0L;
            long wOk = w.getVolumeOk() != null ? w.getVolumeOk() : 0L;
            double wTaux = wTotal > 0 ? round1((wOk * 100.0) / wTotal) : 0.0;

            return WeeklyStatDto.builder()
                    .semaine(w.getSemaine())
                    .label("S" + w.getSemaine())
                    .volumeTotal(wTotal)
                    .volumeOk(wOk)
                    .taux(wTaux)
                    .build();
        }).toList();

        // Trouver le Volume Max parmi toutes les semaines (et la semaine correspondante)
        for (WeeklyStatDto stat : weeklyEvolution) {
            if (stat.getVolumeTotal() > volumeMax) {
                volumeMax = stat.getVolumeTotal();
                semaineMax = stat.getSemaine();
            }
        }

        // 3. Calcul des 5 indicateurs clés
        double tauxMoyen = volumeTotal > 0
                ? round1((volumeOk * 100.0) / volumeTotal)
                : 0.0;

        double volumeMoyenSemaine = (maxSemaine != null && maxSemaine > 0)
                ? round1((double) volumeTotal / maxSemaine)
                : 0.0;

        KpiSummaryDto kpis = KpiSummaryDto.builder()
                .volumeTotal(volumeTotal)
                .volumeOk(volumeOk)
                .tauxMoyen(tauxMoyen)
                .volumeMoyenSemaine(volumeMoyenSemaine)
                .volumeMax(volumeMax)
                .semaineMax(semaineMax)
                .maxSemaine(maxSemaine)
                .build();

        return DashboardResponseDto.builder()
                .batchId(batch.getId())
                .fileName(batch.getFileName())
                .uploadedAt(batch.getUploadedAt())
                .region(normalizedRegion != null ? normalizedRegion : "ALL")
                .type(normalizedType != null ? normalizedType : "ALL")
                .kpis(kpis)
                .weeklyEvolution(weeklyEvolution)
                .build();
    }

    private ImportBatch resolveBatch(Long batchId) {
        if (batchId != null) {
            return importBatchRepository.findById(batchId)
                    .orElseThrow(() -> new IllegalArgumentException("Aucun import trouvé avec l'ID : " + batchId));
        }
        return importBatchRepository.findLatestByKind(ImportKind.ACTIVITE.name()).orElse(null);
    }

    private String normalizeFilter(String value) {
        if (value == null || value.isBlank() || "ALL".equalsIgnoreCase(value.trim())) {
            return null;
        }
        String decomposed = Normalizer.normalize(value.trim(), Normalizer.Form.NFD);
        return decomposed.replaceAll("\\p{M}", "").toUpperCase(Locale.ROOT);
    }

    private double round1(double value) {
        return BigDecimal.valueOf(value)
                .setScale(1, RoundingMode.HALF_UP)
                .doubleValue();
    }

    private DashboardResponseDto emptyDashboard(String region, String type) {
        return DashboardResponseDto.builder()
                .batchId(null)
                .fileName(null)
                .uploadedAt(null)
                .region(region != null ? region.toUpperCase(Locale.ROOT) : "ALL")
                .type(type != null ? type.toUpperCase(Locale.ROOT) : "ALL")
                .kpis(KpiSummaryDto.builder()
                        .volumeTotal(0L)
                        .volumeOk(0L)
                        .tauxMoyen(0.0)
                        .volumeMoyenSemaine(0.0)
                        .volumeMax(0L)
                        .semaineMax(null)
                        .maxSemaine(null)
                        .build())
                .weeklyEvolution(Collections.emptyList())
                .build();
    }
}