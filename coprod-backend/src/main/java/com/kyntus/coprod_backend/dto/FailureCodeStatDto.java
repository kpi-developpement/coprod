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
public class FailureCodeStatDto {
    private String code;            // Clé unique (ex: "A5", "R2_ANC", "AUTRES")
    private String label;           // Libellé affiché (ex: "R2 – Refus RDV")
    private String libelle;         // Libellé Echec Niveau 2 (ex: "Client absent")
    private String porteur;         // Porteur responsable (ex: "ANC")
    private List<Long> parSemaine;  // Aligné sur FailureAnalysisDto.semaines
    private long total;
    private double part;            // total / total échecs, en %
    private boolean autres;         // Ligne agrégée "AUTRES"
    private List<String> codesInclus; // Codes regroupés dans AUTRES
}
