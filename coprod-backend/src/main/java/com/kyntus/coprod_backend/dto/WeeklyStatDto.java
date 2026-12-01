package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WeeklyStatDto {
    private Integer semaine;
    private String label;        // Ex: "S1", "S20", "S43"
    private long volumeTotal;
    private long volumeOk;
    private double taux;         // En % (ex: 75.5)
}