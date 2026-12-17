package com.kyntus.coprod_backend.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class StockDossierDto {
    private String numInter;
    private String type;
    private String region;
    private String statut;
    private String societe;
    private String technicien;
    private LocalDate dateRdv;
    private Integer anciennete;     // jours
    private String tranche;         // GT15, GT30, GT60
    private String commentaire;     // dernier commentaire technicien (export)
    private String situation;       // saisie manuelle (persistée)
    private LocalDateTime situationMaj;
}
