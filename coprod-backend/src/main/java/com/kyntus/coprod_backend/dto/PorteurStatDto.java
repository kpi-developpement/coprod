package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class PorteurStatDto {
    private String porteur;         // Clé (ex: "ANC_RESEAUX")
    private String label;           // Libellé (ex: "ANC – Réseaux")
    private List<String> codes;     // Codes rattachés (ex: [O6, E1])
    private long total;
    private double part;            // total / total échecs, en %
}
