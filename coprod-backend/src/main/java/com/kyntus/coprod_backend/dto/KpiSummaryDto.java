package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class KpiSummaryDto {
    private long volumeTotal;
    private long volumeOk;
    private double tauxMoyen;           // En % (ex: 73.9)
    private double volumeMoyenSemaine;  // Volume Total / Max Semaine (ex: 372.8)
    private long volumeMax;             // Max volume total sur une semaine (ex: 486)
    private Integer semaineMax;         // Numéro de la semaine du pic (ex: 20 -> "S20")
    private Integer maxSemaine;         // Plus grande semaine trouvée dans le dataset (ex: 43)
}