package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WeeklyFailureDto {
    private Integer semaine;
    private String label;
    private long interventions;     // Nombre de lignes du type filtré (ex: RACC)
    private long echecs;            // Nombre de "ECHEC TERMINE"
    private double tauxEchec;       // échecs / interventions, en % (ex: 32.0)
}
