package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockAnalysisDto {
    private Long batchId;
    private String fileName;
    private LocalDateTime uploadedAt;
    private LocalDate exportDate;
    private LocalDate dateReference;
    private LocalDate dateReferenceDefaut;
    private String region;
    private String type;
    private String societe;
    private List<String> societesDisponibles;

    private long totalStock;
    private long totalRacc;
    private long totalSav;
    private long totalAutres;
    private double partRacc;
    private double partSav;
    private long ancienneteSup15;
    private double partSup15;
    private long ancienneteSup30;
    private double partSup30;
    private long sansDate;
    private long premieresTranches;          // <5 j + >5 j
    private double partPremieresTranches;
    private Double ancienneteMoyenne;        // jours

    private List<StockTrancheDto> tranches;
    private List<StockStatutDto> statuts;
    private List<StockDossierDto> dossiers;  // ancienneté > 15 j, plus anciens d abord

    private List<StockSnapshotDto> historique;
    private Double backlogMoyen;
    private Long deltaPrecedent;
}
